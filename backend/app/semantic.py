"""Local passage embeddings for transcript Q&A."""
import hashlib
import os
import platform
import tempfile
from collections import OrderedDict
from pathlib import Path
from threading import Lock

import httpx
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

from .analysis import Segment
from .retrieval import terms

MODEL_URL = "https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2/resolve/a3ded7f"
CACHE_DIR = Path(__file__).resolve().parents[1] / ".embedding-cache"
MAX_CACHED_TRANSCRIPTS = 8


class SemanticUnavailable(Exception):
    pass


def passages(segments: list[Segment]) -> list[list[Segment]]:
    groups = []
    current = []
    length = 0
    for segment in segments:
        if current and (length + len(segment.text) > 320 or
                        (current[0].start is not None and segment.start is not None
                         and segment.start - current[0].start > 45)):
            groups.append(current)
            current = []
            length = 0
        current.append(segment)
        length += len(segment.text) + 1
    if current:
        groups.append(current)
    return groups


def model_file(remote_path: str, cached_name: str) -> Path:
    CACHE_DIR.mkdir(exist_ok=True)
    destination = CACHE_DIR / cached_name
    if destination.is_file():
        return destination
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=CACHE_DIR, delete=False) as output:
            temporary = Path(output.name)
            with httpx.stream("GET", f"{MODEL_URL}/{remote_path}?download=true",
                              follow_redirects=True, timeout=30) as response:
                response.raise_for_status()
                for chunk in response.iter_bytes():
                    output.write(chunk)
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    return destination


class PassageEncoder:
    def __init__(self):
        variant = "model_qint8_arm64.onnx" if platform.machine().lower() in ("arm64", "aarch64") else "model_quint8_avx2.onnx"
        model = model_file("onnx/" + variant, variant)
        self.tokenizer = Tokenizer.from_file(str(model_file("tokenizer.json", "tokenizer.json")))
        self.tokenizer.enable_truncation(max_length=128)
        self.tokenizer.enable_padding(pad_id=self.tokenizer.token_to_id("<pad>"), pad_token="<pad>")
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.session = ort.InferenceSession(str(model), sess_options=options, providers=["CPUExecutionProvider"])

    def encode(self, texts: list[str]) -> np.ndarray:
        batches = []
        for index in range(0, len(texts), 32):
            encoding = self.tokenizer.encode_batch(texts[index:index + 32])
            masks = np.asarray([item.attention_mask for item in encoding], dtype=np.int64)
            inputs = {
                "input_ids": np.asarray([item.ids for item in encoding], dtype=np.int64),
                "attention_mask": masks,
                "token_type_ids": np.asarray([item.type_ids for item in encoding], dtype=np.int64),
            }
            output = self.session.run(None, {item.name: inputs[item.name] for item in self.session.get_inputs()})[0]
            mask = masks[..., None].astype(np.float32)
            batches.append((output * mask).sum(axis=1) / np.maximum(mask.sum(axis=1), 1))
        vectors = np.concatenate(batches)
        return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-9)


class SemanticIndex:
    def __init__(self):
        self._model = None
        self._cache = OrderedDict()
        self._lock = Lock()

    def _vectors(self, texts):
        return self._model.encode(texts)

    def retrieve(self, transcript: str, segments: list[Segment], question: str, limit: int = 4) -> list[Segment]:
        groups = passages(segments)
        digest = hashlib.sha256(transcript.encode("utf8")).digest()
        try:
            with self._lock:
                if self._model is None:
                    self._model = PassageEncoder()
                if digest not in self._cache:
                    texts = [" ".join(segment.text for segment in group) for group in groups]
                    self._cache[digest] = self._vectors(texts)
                    if len(self._cache) > MAX_CACHED_TRANSCRIPTS:
                        self._cache.popitem(last=False)
                self._cache.move_to_end(digest)
                similarities = self._cache[digest] @ self._vectors([question])[0]
        except Exception as exc:
            raise SemanticUnavailable("Semantic search is temporarily unavailable. Try again.") from exc

        query_terms = terms(question)
        overlap = [
            len(query_terms & terms(" ".join(segment.text for segment in group)))
            for group in groups
        ]
        eligible = [index for index, score in enumerate(similarities)
                    if score >= 0.23 or overlap[index]]
        top = sorted(
            eligible,
            key=lambda index: float(similarities[index]) + 0.10 * overlap[index] / max(1, len(query_terms)),
            reverse=True,
        )[:limit]
        return [segment for i in top for segment in groups[i]]


semantic_index = SemanticIndex()
