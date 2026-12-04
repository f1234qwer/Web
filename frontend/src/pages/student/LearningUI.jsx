import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { api } from '../../api/client.js';
import './student-learning.css';

export function useLearningResource(path, revision = 0) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult({ path, revision, attempt, data }); })
      .catch((error) => { if (!controller.signal.aborted) setResult({ path, revision, attempt, error }); });
    return () => controller.abort();
  }, [path, revision, attempt]);

  const current = result?.path === path && result?.revision === revision && result?.attempt === attempt
    ? result
    : null;
  return {
    data: current?.data,
    error: current?.error,
    loading: Boolean(path && !current),
    retry: () => setAttempt((value) => value + 1),
  };
}

const dateFormatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium' });

export function learningDate(value) {
  return value ? dateFormatter.format(new Date(value)) : '';
}

export function useLearningLogin() {
  const { pathname, search } = useLocation();
  return '/login?returnTo=' + encodeURIComponent(pathname + search);
}

export function BackLink({ to = '/', children }) {
  return <Link className="lp-back" to={to}><ArrowLeft size={16} aria-hidden="true" />{children}</Link>;
}

export function LearningState({ loading, error, retry, title, children }) {
  if (loading) return <div className="lp-state" role="status">불러오는 중…</div>;
  return (
    <div className="lp-state" role={error ? 'alert' : undefined}>
      {error && <AlertCircle size={24} aria-hidden="true" />}
      {title && <strong>{title}</strong>}
      <span>{error?.message || children}</span>
      {error && retry && <button className="lp-button lp-secondary" type="button" onClick={retry}>다시 시도</button>}
    </div>
  );
}

export function LearningPagination({ page, totalCount, pageSize, onChange }) {
  const pages = Math.ceil(totalCount / pageSize);
  if (pages <= 1) return null;
  return (
    <nav className="lp-pagination" aria-label="페이지 이동">
      <button type="button" aria-label="이전 페이지" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span> {page} / {pages} </span>
      <button type="button" aria-label="다음 페이지" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}
