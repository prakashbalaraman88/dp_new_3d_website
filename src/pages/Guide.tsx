import { useState } from 'react';
import { Link } from 'react-router-dom';
import ProjectForm from '../components/ProjectForm';
import type { Guide as GuideContent } from '../content/guides';
import './Privacy.css';
import './Guide.css';

export default function Guide({ guide }: { guide: GuideContent }) {
  const [isFormOpen, setIsFormOpen] = useState(false);

  return (
    <main className="dp-privacy dp-guide">
      <header>
        <p>{guide.eyebrow}</p>
        <h1>{guide.title}<br /><em>{guide.accent}</em></h1>
        <div className="dp-guide__intro">{guide.intro}</div>
        <button type="button" onClick={() => setIsFormOpen(true)}>Tell us about your home</button>
      </header>

      <div className="dp-privacy__body">
        {guide.answers.map((answer) => (
          <section key={answer.question}>
            <h2>{answer.question}</h2>
            <div>
              {answer.paragraphs.map((text) => <p key={text}>{text}</p>)}
              {answer.list && <ul>{answer.list.map((item) => <li key={item}>{item}</li>)}</ul>}
            </div>
          </section>
        ))}
        <nav aria-label="Related pages">
          {guide.links.map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}
        </nav>
      </div>

      <ProjectForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} />
    </main>
  );
}
