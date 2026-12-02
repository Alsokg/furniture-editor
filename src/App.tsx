import { PartsList } from './components/PartsList';
import { Sidebar } from './components/Sidebar';
import { Viewport } from './components/Viewport';

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Furniture Editor</h1>
        <span className="subtitle">MVP — one-section cabinet</span>
      </header>
      <aside>
        <Sidebar />
      </aside>
      <main>
        <div className="viewport">
          <Viewport />
        </div>
        <section className="parts">
          <PartsList />
        </section>
      </main>
    </div>
  );
}
