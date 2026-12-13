import { AudioLines } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Brand() {
  return <Link to="/" className="brand"><span className="brand-icon"><AudioLines size={19} /></span>TubeMind<span className="brand-ai">AI</span></Link>
}
