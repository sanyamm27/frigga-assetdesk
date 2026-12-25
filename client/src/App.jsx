import { Routes, Route } from 'react-router-dom';

function Home() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl bg-white p-8 shadow-sm border border-slate-200 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">AssetDesk</h1>
        <p className="mt-2 text-sm text-slate-600">
          Office Equipment Lending and Tracking System
        </p>
        <span className="mt-4 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
          Project Initialized
        </span>
      </div>
    </main>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
}

export default App;
