import { renderToStaticMarkup } from 'react-dom/server';
import { Outlet, Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server';
import Breadcrumbs from './components/Breadcrumbs';
import Footer from './components/Footer';
import Navbar from './components/Navbar';
import ProjectDetail from './components/Projects/ProjectDetail';
import Projects from './components/Projects/index';
import Showcase from './discover/Showcase';
import { guides } from './content/guides';
import { walkthroughSegments } from './experience/walkthrough';
import About from './pages/About';
import BlogArticle from './pages/Blog/BlogArticle';
import BlogIndex from './pages/Blog/BlogIndex';
import Calculator from './pages/Calculator';
import Guide from './pages/Guide';
import InteriorCalculator from './pages/InteriorCalculator';
import Privacy from './pages/Privacy';
import ServicesPage from './pages/Services';

// Build-time only: scripts/prerender-seo.mjs renders each public page through
// this file so crawlers that skip JavaScript get the text visitors see.
// Keep the routes in step with App.tsx, which lazy-loads the same pages.

function Home() {
  const [lead, ...rest] = walkthroughSegments.flatMap((segment) => segment.acts);
  return (
    <>
      <header>
        <p>{lead.eyebrow}</p>
        <h1>{lead.title}</h1>
        <p>{lead.card.blurb}</p>
        {rest.map((act) => (
          <section key={act.title}>
            <h2>{act.title}</h2>
            <p>{act.card.blurb}</p>
          </section>
        ))}
      </header>
      <Showcase answers={{}} showStyleReport={false} />
    </>
  );
}

function SiteLayout() {
  return (
    <>
      <Navbar />
      <Breadcrumbs />
      <Outlet />
      <Footer />
    </>
  );
}

export const renderPage = (path: string) => renderToStaticMarkup(
  <StaticRouter location={path}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<SiteLayout />}>
        <Route path="/about" element={<About />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/calculator" element={<Calculator />} />
        <Route path="/interior-calculator" element={<InteriorCalculator />} />
        <Route path="/privacy" element={<Privacy />} />
        {guides.map((guide) => <Route key={guide.path} path={guide.path} element={<Guide guide={guide} />} />)}
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogArticle />} />
        <Route path="/project/:id" element={<ProjectDetail />} />
      </Route>
    </Routes>
  </StaticRouter>,
);
