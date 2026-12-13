import { ArrowRight, BookOpen, Check, Clock3, FileText, Link2, MessageSquare } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import Dashboard from '../components/Dashboard.jsx'
import VideoForm from '../components/VideoForm.jsx'

const features = [
  { icon: FileText, label: 'Structured summaries', title: 'Grounded notes in English, Hindi, or Hinglish', detail: 'Break complex lectures into clear concepts and chapters.', example: '02:14  ·  Practice retrieving first' },
  { icon: MessageSquare, label: 'Chat preview', title: 'Ask questions and follow the source', detail: 'Explore how a brief answer can link back to supporting excerpts.', example: 'How can I tell what I actually remember?' },
  { icon: BookOpen, label: 'Study tools', title: 'Flashcards, quizzes & mind maps', detail: 'Turn a lesson into material you can practice and review.', example: 'Why can rereading feel productive?' },
  { icon: Clock3, label: 'Personal library', title: 'Organize your learning in one place', detail: 'Keep track of lectures and return to the moments that matter.', example: 'Active recall  ·  Saved lesson' },
]

const plans = [
  { name: 'Starter', price: '$0', details: ['Sample workspace', 'Transcript search', 'Timestamped notes'] },
  { name: 'Pro', price: '$18', details: ['Long-video analysis', 'Source-grounded AI chat', 'Interactive study tools'] },
]

export default function Landing() {
  const reduced = useReducedMotion()
  return <>
    <header className="site-header"><div className="container header-inner"><Brand />
      <nav aria-label="Main navigation"><a href="#product">Product</a><a href="#how">How it works</a><a href="#features">Features</a><Link to="/library">Library</Link></nav>
      <Link to="/new" className="button primary">Get started <ArrowRight size={15} /></Link>
    </div></header>
    <main>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-kicker"><span /> AI-POWERED VIDEO LEARNING</div>
          <h1>Watch less.<br /><span>Understand more.</span></h1>
          <p className="hero-copy">Transform hours of video into meaningful insights, structured knowledge, and interactive learning experiences.</p>
          <VideoForm />
        </div>
      </section>
      <section id="product" className="container product" aria-label="Product preview">
        <motion.div className="preview-frame" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="window-bar"><span className="window-controls" aria-hidden="true"><i /><i /><i /></span><span>TubeMind workspace</span><Link to="/workspace">Open demo <ArrowRight size={13} /></Link></div>
          <Dashboard preview />
        </motion.div>
      </section>
      <section id="how" className="container landing-section">
        <h2>From raw transcript to<br />structured mastery</h2>
        <p className="section-detail">Three steps from a video link to a lesson you can revisit.</p>
        <div className="steps">
          {[{ icon: Link2, title: 'Paste a link', detail: 'Start with a YouTube lecture, tutorial or interview.' }, { icon: FileText, title: 'Analyze the transcript', detail: 'Organize the source into concepts and timestamped moments.' }, { icon: Check, title: 'Explore and review', detail: 'Follow the key ideas and revisit parts that need a closer look.' }].map(({ icon: Icon, title, detail }) => <article key={title}><Icon size={20} /><h3>{title}</h3><p>{detail}</p></article>)}
        </div>
      </section>
      <section id="features" className="container landing-section">
        <h2>Built for deep comprehension</h2>
        <p className="section-detail">Explore the product features through sample content.</p>
        <div className="feature-grid">{features.map(({ icon: Icon, label, title, detail, example }) => <article key={title}>
          <div className="feature-label"><Icon size={16} />{label}</div><h3>{title}</h3><p>{detail}</p>
          <div className="feature-example">{example}</div>
        </article>)}</div>
      </section>
      <section id="pricing" className="pricing-band"><div className="container landing-section">
        <h2>Simple, transparent plans</h2>
        <p className="section-detail">Illustrative pricing preview. Subscriptions are planned.</p>
        <div className="pricing-grid">{plans.map(({ name, price, details }) => <article key={name}>
          <h3>{name}</h3><p className="plan-price">{price}<small> / month</small></p>
          <ul>{details.map((item) => <li key={item}><Check size={14} />{item}</li>)}</ul>
          <Link className={'button ' + (name === 'Pro' ? 'primary' : 'secondary')} to="/workspace">Explore the demo <ArrowRight size={14} /></Link>
        </article>)}</div>
      </div>
      </section>
      <section className="container final-cta"><h2>Turn your watch-later queue into lasting knowledge.</h2><Link className="button primary" to="/new">Try a video link <ArrowRight size={16} /></Link></section>
    </main>
    <footer className="site-footer"><div className="container footer-inner"><Brand /><span>Watch less. Understand more.</span><nav aria-label="Footer navigation"><a href="#product">Product</a><a href="#features">Features</a><Link to="/library">Library</Link></nav></div></footer>
  </>
}
