import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, Download, FileArchive, ListVideo, MessageSquareText, Play } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth.jsx';
import { BackLink, LearningPagination, LearningState, learningDate, useLearningLogin, useLearningResource } from './LearningUI.jsx';
const LessonPlayer = lazy(() => import('./LessonPlayer.jsx'));

export default function LessonPage() {
  const { lessonId } = useParams();
  const { user, loading: authLoading } = useAuth();
  const loginUrl = useLearningLogin();
  const lessonUrl = '/api/lessons/' + lessonId;
  const request = useLearningResource(!authLoading && user ? lessonUrl : null, user?.id);
  const lesson = request.data;
  const coursePath = lesson ? '/courses/' + lesson.courseId : '/';
  const course = useLearningResource(lesson ? '/api' + coursePath : null, user?.id);

  return (
    <div className="lp-shell">
      <BackLink to={coursePath}>{lesson ? '강좌 상세' : '전체 강좌'}</BackLink>
      {authLoading && <div className="lp-card"><LearningState loading /></div>}
      {!authLoading && !user && (
        <div className="lp-card lp-access">
          <h1>로그인이 필요해요.</h1>
          <p>계정에 로그인하면 수강 중인 강의와 자료를 이용할 수 있어요.</p>
          <Link className="lp-button lp-primary" to={loginUrl}>로그인</Link>
        </div>
      )}
      {!authLoading && user && !lesson && <div className="lp-card"><LearningState {...request} /></div>}
      {lesson && (
        <>
          <header className="lp-watch-heading">
            <p><BookOpen size={17} aria-hidden="true" />{course.data?.title ?? (lesson.type === 'video' ? '강의 시청' : '강의 자료')}</p>
            <h1>{lesson.title}</h1>
          </header>
          <div className="lp-watch-layout">
            <div className="lp-watch-main">
              {lesson.type === 'video' ? (
                <>
                  {lesson.videoUrl ? (
                    <Suspense fallback={<div className="lp-video-shell lp-video-state"><LearningState loading /></div>}>
                      <LessonPlayer key={user.id + ':' + lesson.id} lessonUrl={lessonUrl} videoUrl={lesson.videoUrl}
                        progressEnabled={user.role === 'student'} userId={user.id} />
                    </Suspense>
                  ) : <div className="lp-card"><LearningState title="아직 등록된 동영상이 없어요." /></div>}
                  <LessonQuestions key={user.id + ':' + lesson.id} lessonUrl={lessonUrl} canAsk={user.role === 'student'} />
                </>
              ) : (
                <section className="lp-card lp-download-panel">
                  <div className="lp-download-icon"><FileArchive size={27} aria-hidden="true" /></div>
                  <div><h2>{lesson.originalName || '강의 자료'}</h2><p>압축 파일</p></div>
                  {lesson.downloadUrl && <a className="lp-button lp-primary" href={lesson.downloadUrl} download><Download size={17} aria-hidden="true" /> 자료 다운로드</a>}
                </section>
              )}
            </div>
            <aside className="lp-card lp-watch-curriculum" aria-label="강의 목차">
              <div className="lp-section-heading"><h2>강의 목차</h2><ListVideo size={21} aria-hidden="true" /></div>
              {course.data ? course.data.sections.map((section) => (
                <div className="lp-rail-section" key={section.id}>
                  <h3>{section.title}</h3>
                  {(section.lessons ?? []).map((item) => (
                    <Link className="lp-rail-link" to={'/lessons/' + item.id} key={item.id}
                      aria-current={item.id === lesson.id ? 'page' : undefined}>
                      {item.type === 'video' ? <Play size={15} aria-hidden="true" /> : <FileArchive size={15} aria-hidden="true" />}
                      <span>{item.title}</span>
                    </Link>
                  ))}
                </div>
              )) : <LearningState {...course} />}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function LessonQuestions({ lessonUrl, canAsk }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [content, setContent] = useState('');
  const [status, setStatus] = useState({ pending: false, error: '' });
  const url = lessonUrl + '/questions';
  const request = useLearningResource(url + '?page=' + page + '&pageSize=10', revision);

  async function submit(event) {
    event.preventDefault();
    const text = content.trim();
    if (status.pending || !text) return;
    setStatus({ pending: true, error: '' });
    try {
      await api(url, { method: 'POST', body: { content: text } });
      setContent('');
      setPage(1);
      setRevision((value) => value + 1);
      setStatus({ pending: false, error: '' });
    } catch (error) {
      setStatus({ pending: false, error: error.message });
    }
  }

  return (
    <section className="lp-card lp-questions">
      <div className="lp-section-heading">
        <div><h2>질문과 답변</h2>{request.data && <p>전체 {request.data.totalCount}개</p>}</div>
        <MessageSquareText size={22} aria-hidden="true" />
      </div>
      {canAsk && (
        <form className="lp-question-form lp-form-section" onSubmit={submit}>
          <label htmlFor="question-content">강의에 대해 질문하기</label>
          <textarea id="question-content" name="content" rows={3} maxLength={2000} required
            placeholder="궁금한 점을 작성해 주세요." value={content} onChange={(event) => setContent(event.target.value)} />
          {status.error && <p className="lp-error" role="alert">{status.error}</p>}
          <button className="lp-button lp-primary" type="submit" disabled={status.pending || !content.trim()}>
            {status.pending ? '등록 중…' : '질문 등록'}
          </button>
        </form>
      )}
      {request.data ? (
        <>
          {!request.data.items.length && <LearningState title="아직 등록된 질문이 없어요." />}
          {request.data.items.map((question) => (
            <article className="lp-comment" key={question.id}>
              <div className="lp-comment-meta">
                <strong>{question.userName}</strong>
                <time dateTime={question.createdAt}>{learningDate(question.createdAt)}</time>
                <span className={'lp-question-status' + (question.answer ? ' is-answered' : '')}>{question.answer ? '답변 완료' : '답변 대기'}</span>
              </div>
              <p>{question.content}</p>
              {question.answer && (
                <div className="lp-answer">
                  <div className="lp-comment-meta">
                    <strong>{question.answer.adminName}</strong>
                    <span>관리자 답변</span>
                    <time dateTime={question.answer.updatedAt}>{learningDate(question.answer.updatedAt)}</time>
                  </div>
                  <p>{question.answer.content}</p>
                </div>
              )}
            </article>
          ))}
          <LearningPagination page={page} totalCount={request.data.totalCount} pageSize={10} onChange={setPage} />
        </>
      ) : <LearningState {...request} />}
    </section>
  );
}
