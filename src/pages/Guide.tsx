import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { projects } from '../components/Projects/data';
import ProjectForm from '../components/ProjectForm';
import VideoTestimonials from '../components/VideoTestimonials';
import type { Guide as GuideContent, Photo } from '../content/guides';
import './Guide.css';

// Silent film that loads and plays only while on screen, and never for reduced motion.
function QuietFilm({ src, poster, loop = true }: { src: string; poster: string; loop?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => undefined);
      else video.pause();
    }, { threshold: 0.35 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [src]);

  return <video ref={ref} src={src} poster={poster} muted loop={loop} playsInline preload="none" aria-hidden="true" />;
}

function PhotoFigure({ photo, eager = false }: { photo: Photo; eager?: boolean }) {
  const smallWidth = Math.min(photo.width, 1100);
  return (
    <img
      src={photo.src}
      srcSet={photo.preview === photo.src ? undefined : `${photo.preview} ${smallWidth}w, ${photo.src} ${Math.min(photo.width, 2400)}w`}
      sizes={eager ? '100vw' : '(max-width: 860px) 100vw, 55vw'}
      alt={photo.alt}
      width={photo.width}
      height={photo.height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
}

export default function Guide({ guide }: { guide: GuideContent }) {
  const [isFormOpen, setIsFormOpen] = useState(false);

  return (
    <main className="dp-guide" key={guide.path}>
      <header className="dp-guide__hero">
        <div className="dp-guide__hero-media">
          <PhotoFigure photo={guide.hero} eager />
          {guide.heroFilm && <QuietFilm src={guide.heroFilm} poster={guide.hero.src} loop={false} />}
        </div>
        <div className="dp-guide__hero-text">
          <p>{guide.eyebrow}</p>
          <h1>{guide.title}<br /><em>{guide.accent}</em></h1>
          <div className="dp-guide__intro">{guide.intro}</div>
          <div className="dp-guide__actions">
            <button type="button" onClick={() => setIsFormOpen(true)}>Tell us about your home</button>
            <Link to="/projects">See finished homes</Link>
          </div>
        </div>
        <small>{guide.hero.caption}</small>
      </header>

      <dl className="dp-guide__facts">
        {guide.facts.map((fact) => (
          <div key={fact.value}><dt>{fact.value}</dt><dd>{fact.label}</dd></div>
        ))}
      </dl>

      <div className="dp-guide__answers">
        {guide.answers.map((answer) => (
          <section key={answer.question} className={answer.photo ? 'has-photo' : undefined}>
            {answer.photo && (
              <figure className={answer.photo.height > answer.photo.width ? 'is-tall' : undefined}>
                <PhotoFigure photo={answer.photo} />
                <figcaption>{answer.photo.caption}</figcaption>
              </figure>
            )}
            <div className="dp-guide__answer-text">
              <h2>{answer.question}</h2>
              {answer.paragraphs.map((text) => <p key={text}>{text}</p>)}
              {answer.list && <ul>{answer.list.map((item) => <li key={item}>{item}</li>)}</ul>}
            </div>
          </section>
        ))}
      </div>

      <section className="dp-guide__films" aria-labelledby="guide-films-title">
        <h2 id="guide-films-title">Finished homes, <em>on film.</em></h2>
        <div>
          {projects.map((project) => (
            <Link key={project.id} to={`/project/${project.id}`}>
              <QuietFilm src={`/videos/loops/${project.id}.mp4`} poster={project.film?.poster ?? project.images[0].preview} />
              <span>{project.title}<ArrowUpRight size={18} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>

      {guide.clientFilms && <VideoTestimonials />}

      <nav className="dp-guide__links" aria-label="Related pages">
        {guide.links.map((link) => <Link key={link.to} to={link.to}>{link.label}<ArrowUpRight size={18} aria-hidden="true" /></Link>)}
      </nav>

      <ProjectForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} />
    </main>
  );
}
