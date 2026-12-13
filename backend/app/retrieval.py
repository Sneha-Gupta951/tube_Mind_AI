import json
import re
from collections import Counter
from .analysis import Insight, Summary

def terms(text):
    return set(re.findall(r"[\w\u0900-\u097f]+", text.casefold())) - set(
        "the an a is in at it of for to and or are this that from with what how does do why when who which about you can explain me".split()
    )

def extract(segment):
    return Insight(text=segment.text[:1200], source_ids=[segment.id])

def highlights(segments, mode):
    freq = Counter(t for s in segments for t in terms(s.text))
    def score(s):
        words = terms(s.text)
        return sum(freq[t] for t in words) / max(1,len(words))**0.5
    count = min(len(segments), 3 if mode=="Quick" else 6)
    picks = [max(segments[i*len(segments)//count:(i+1)*len(segments)//count],key=score)
             for i in range(count)]
    lead = max(picks,key=score)
    return Summary(summary=extract(lead), takeaways=[extract(s) for s in picks if s!=lead] or [extract(lead)])


GROQ_TRANSCRIPT_BUDGET = 4_800


def fit_summary_context(segments):
    def serialized_size(segment):
        return len(json.dumps(segment.model_dump(), ensure_ascii=False).encode("utf8")) + 2

    sizes = {segment.id: serialized_size(segment) for segment in segments}
    if sum(sizes.values()) <= GROQ_TRANSCRIPT_BUDGET:
        return segments

    # Give each part of the video a share of the prompt budget.
    sections = min(16, len(segments))
    section_budget = GROQ_TRANSCRIPT_BUDGET // sections
    selected = []
    for index in range(sections):
        section = segments[index * len(segments) // sections:(index + 1) * len(segments) // sections]
        remaining = section_budget
        ranked = sorted(section, key=lambda segment: len(terms(segment.text)), reverse=True)
        if index == sections - 1:
            # Preserve a closing passage even if earlier passages have more keywords.
            closing = section[-1]
            ranked = [closing, *[segment for segment in ranked if segment.id != closing.id]]
        for segment in ranked:
            if sizes[segment.id] <= remaining:
                selected.append(segment)
                remaining -= sizes[segment.id]
        if remaining == section_budget:
            segment = ranked[0]
            empty_size = serialized_size(segment.model_copy(update={"text": ""}))
            snippet = segment.text.encode("utf8")[:max(1, remaining - empty_size)].decode("utf8", errors="ignore")
            while snippet and serialized_size(segment.model_copy(update={"text": snippet})) > remaining:
                snippet = snippet[:len(snippet) // 2]
            if snippet:
                selected.append(segment.model_copy(update={"text": snippet}))

    return sorted(selected, key=lambda segment: segment.id)
