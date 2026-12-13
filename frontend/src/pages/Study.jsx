import { analyzeTranscript } from '../utils/analysisApi.js'
import {useMemo,useState} from 'react'

function deck(segments){
  const cards=[]
  for(const s of segments){
    const word=s.text.match(/[\p{L}\p{M}]+/gu)?.filter(w=>w.length>=3).sort((a,b)=>b.length-a.length)[0]
    if(word&&!cards.some(c=>c.word.toLowerCase()===word.toLowerCase())){
      cards.push({word,question:s.text.replaceAll(word,'_____'),id:s.id})
    }
    if(cards.length===10)break
  }
  return cards
}

function LocalStudy({segments}){
  const cards=useMemo(()=>deck(segments),[segments])
  const [index,next]=useState(0)
  const [answers,set]=useState({})
  const [quiz,toggle]=useState(false)
  if(!cards.length)return <p>More text needed for practice.</p>
  const card=cards[index]
  const choices=[...cards.slice(index),...cards.slice(0,index)].slice(0,4).sort((a,b)=>a.word.localeCompare(b.word))
  function reset(){set({});next(0)}
  return <div className="lesson">
    <h2>{quiz?'Quiz':'Flashcards'} · {index+1}/{cards.length}</h2>
    <p>Fill in the missing word from segment {card.id}.</p>
    <p>{card.question}</p>
    {quiz?choices.map(c=><button className="button secondary" disabled={!!answers[index]} key={c.id} onClick={()=>set({...answers,[index]:c.word})}>{c.word}</button>):
      <button className="button secondary" onClick={()=>set({...answers,[index]:answers[index]?null:card.word})}>Flip card</button>}
    {answers[index]&&<p><strong>{quiz?(answers[index]===card.word?'Correct · ':'Review · '):''}{card.word}</strong></p>}
    {quiz&&<p>Score {cards.filter((c,i)=>answers[i]===c.word).length}/{cards.length}</p>}
    <button className="button primary" disabled={quiz&&!answers[index]} onClick={()=>index+1===cards.length?reset():next(index+1)}>{index+1===cards.length?'Restart':'Next'}</button>
    {cards.length>1&&<button className="button secondary" onClick={()=>{reset();toggle(!quiz)}}>{quiz?'Flashcards':'Start quiz'}</button>}
  </div>
}


export default function Study({ result, update, jump, time }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [quiz, setQuiz] = useState(false)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [answers, setAnswers] = useState([])
  const cards = result.study
  const card = cards?.[index]

  async function generate() {
    setBusy(true)
    setError('')
    try {
      const response = await analyzeTranscript({
        video_url: 'https://youtu.be/' + result.video_id,
        transcript: result.transcript,
        language: result.language || 'English'
      }, AbortSignal.timeout(40000), '/api/v1/study')
      const study = response.cards.map(item => {
        const choices = [...item.distractors]
        choices.splice(Math.floor(Math.random() * 4), 0, item.answer)
        return { ...item, choices }
      })
      update(current => current?.key === result.key ? { ...current, study } : current)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  function restart(asQuiz) {
    setQuiz(asQuiz)
    setIndex(0)
    setAnswers([])
    setRevealed(false)
  }

  if (!card) return <>
    <div className="lesson">
      <h2>AI study mode</h2>
      <p>Practice concepts with explanations and source links. Groq uses excerpts from this transcript.</p>
      <button className="button primary" disabled={busy} onClick={generate}>
        {busy ? 'Preparing questions…' : 'Generate quiz and flashcards'}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
    {result.engine === 'local' && <LocalStudy segments={result.segments}/>}
  </>

  const selected = answers[index]
  const show = quiz ? Boolean(selected) : revealed
  const score = cards.filter((item, i) => answers[i] === item.answer).length
  const start = result.segments[card.source_id - 1].start
  const last = index === cards.length - 1

  return <div className="lesson study">
    <h2>{quiz ? 'Quiz' : 'Flashcards'} · {index + 1}/{cards.length}</h2>
    <p><strong>{card.question}</strong></p>
    {quiz ? card.choices.map(choice =>
      <button key={choice} disabled={show} onClick={() => setAnswers([...answers, choice])}
        className={'choice ' + (show && choice === card.answer ? 'correct' : choice === selected ? 'wrong' : '')}>
        {choice}
      </button>
    ) : <button className="button secondary" onClick={() => setRevealed(!revealed)}>
      {show ? 'Hide answer' : 'Flip card'}
    </button>}
    {show && <div aria-live="polite">
      <p><strong>{quiz ? selected === card.answer ? 'Correct' : 'Incorrect' : 'Answer'} · {card.answer}</strong></p>
      <p>{card.explanation}</p>
      <button className="button secondary" onClick={() => jump(card.source_id)}>
        {start == null ? 'Segment ' + card.source_id : 'Watch ' + time(start)}
      </button>
    </div>}
    {quiz && <p>Score {score}/{cards.length}</p>}
    <button className="button primary" disabled={quiz && !show} onClick={() => {
      if (last) return restart(quiz)
      setIndex(index + 1)
      setRevealed(false)
    }}>{last ? 'Restart' : 'Next'}</button>
    <button className="button secondary" onClick={() => restart(!quiz)}>{quiz ? 'Flashcards' : 'Start quiz'}</button>
  </div>
}
