import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom';
import './index.css';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { Dashboard } from './pages/Dashboard';
import { Patients } from './pages/Patients';
import { PatientDetail } from './pages/PatientDetail';
import { Schedule } from './pages/Schedule';
import { Reports } from './pages/Reports';

function NotFound() {
  return (
    <div className="py-24 text-center">
      <p className="text-5xl font-semibold text-ink">404</p>
      <p className="mt-2 text-ink-2">This page doesn’t exist.</p>
      <Link to="/" className="btn-primary mt-6">
        Back to dashboard
      </Link>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Dashboard /> },
      { path: '/patients', element: <Patients /> },
      { path: '/patients/:id', element: <PatientDetail /> },
      { path: '/reports', element: <Reports /> },
      { path: '/schedule', element: <Schedule /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </StrictMode>,
);
