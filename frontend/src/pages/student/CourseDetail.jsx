import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, ChevronRight, ClipboardList, FileArchive, LockKeyhole, Play, Star, Users } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth.jsx';
import { BackLink, LearningPagination, LearningState, learningDate, useLearningLogin, useLearningResource } from './LearningUI.jsx';

export default function CourseDetail() {
  const { courseId } = useParams();
  const [search, setSearch] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const loginUrl = useLearningLogin();
  const [revision, setRevision] = useState(0);
  const [enrollment, setEnrollment] = useState(null);

  const tab = search.get('tab') === 'reviews' ? 'reviews' : 'overview';
  const url = '/api/courses/' + courseId;
  const courseRequest = useLearningResource(url, [user?.id, revision].join(':'));
  const course = courseRequest.data;
  const canLearn = Boolean(course?.isEnrolled || user?.role === 'admin');
  const canReview = course?.isEnrolled && user?.role === 'student';
  const dashboard = tab === 'overview';
  const sections = course?.sections ?? [];
  const lessons = sections.flatMap((section) => section.lessons ?? []);
  const firstLesson = lessons.find((lesson) => lesson.type === 'video') ?? lessons[0];
  const activeEnrollment = enrollment?.courseId === courseId ? enrollment : null;
  const enrolling = activeEnrollment?.pending;

  async function enroll() {
    setEnrollment({ courseId, pending: true });
    try {
      await api(url + '/enrollment', { method: 'POST' });
      setEnrollment(null);
      setRevision((value) => value + 1);
    } catch (error) {
      setEnrollment({ courseId, error });
    }
  }

  return (
    <div className="lp-shell">
      <BackLink>전체 강좌</BackLink>
      {course && (
        <>
          <section className="lp-course-hero">
            <div className="lp-course-intro">
              <p className="lp-course-kicker"><BookOpen size={16} aria-hidden="true" /> 강좌 상세</p>
              <h1>{course.title}</h1>
              <p className="lp-course-byline">{course.instructorName}</p>
              <div className="lp-metrics">
                <span><Star size={17} aria-hidden="true" /> {course.averageRating == null ? '등록된 평점 없음' : Number(course.averageRating).toFixed(1) + ' / 5'}</span>
                <span><Users size={17} aria-hidden="true" /> 수강생 {Number(course.studentCount).toLocaleString('ko-KR')}명</span>
              </div>
            </div>
            <div className="lp-enroll-panel">
              {course.coverImageUrl && <img className="lp-course-cover" src={course.coverImageUrl} alt="" />}
              {authLoading && <p role="status">로그인 상태를 확인하는 중…</p>}
              {!authLoading && !user && <Link className="lp-button lp-primary" to={loginUrl}>로그인하고 수강하기</Link>}
              {!authLoading && user && !canLearn && (
                <button className="lp-button lp-primary" type="button" onClick={enroll} disabled={enrolling}>
                  {enrolling ? '수강 신청 중…' : '수강하기'}
                </button>
              )}
              {!authLoading && canLearn && (
                <>
                  <p className="lp-enrolled"><Check size={17} aria-hidden="true" />{user?.role === 'admin' ? '관리자 열람' : '수강 중'}</p>
                  {firstLesson && <Link className="lp-button lp-primary" to={'/lessons/' + firstLesson.id}>{firstLesson.type === 'video' ? '강의 보기' : '자료 보기'}</Link>}
                </>
              )}
              {activeEnrollment?.error && <p className="lp-error" role="alert">{activeEnrollment.error.message}</p>}
            </div>
          </section>
          <div className="lp-tabs" aria-label="강좌 상세 메뉴">
            <button type="button" aria-pressed={dashboard} onClick={() => setSearch({})}>대시보드</button>
            <button type="button" aria-pressed={!dashboard} onClick={() => setSearch({ tab: 'reviews' })}>수강평</button>
          </div>
          {dashboard ? (
            <div className="lp-detail-body">
              {course.description && (
                <section className="lp-card lp-introduction">
                  <h2>강좌 소개</h2>
                  <p>{course.description}</p>
                </section>
              )}
              <section className="lp-curriculum lp-card">
                <div className="lp-section-heading">
                  <div><h2>강의 목차</h2><p>총 {sections.length}개 섹션 · 학습 항목 {lessons.length}개</p></div>
                  <ClipboardList size={23} aria-hidden="true" />
                </div>
                {sections.length === 0 && <LearningState title="아직 등록된 목차가 없어요." />}
                {sections.map((section) => (
                  <details key={section.id} className="lp-chapter" open>
                    <summary>{section.title}<span>{section.lessons.length}개 항목</span></summary>
                    {section.lessons.length === 0 && <p className="lp-empty-chapter">등록된 학습 항목이 없어요.</p>}
                    {section.lessons.map((lesson) => (
                      <div className="lp-lesson-row" key={lesson.id}>
                        <span className="lp-lesson-icon">
                          {lesson.type === 'video' ? <Play size={16} aria-hidden="true" /> : <FileArchive size={16} aria-hidden="true" />}
                        </span>
                        <span className="lp-lesson-name">{lesson.title}<small>{lesson.type === 'video' ? '동영상' : '강의 자료'}</small></span>
                        {canLearn ? <Link to={'/lessons/' + lesson.id} aria-label={lesson.title + ' 열기'}><ChevronRight size={19} aria-hidden="true" /></Link>
                          : <span className="lp-lock" aria-label="수강 등록 후 이용 가능"><LockKeyhole size={16} aria-hidden="true" /></span>}
                      </div>
                    ))}
                  </details>
                ))}
              </section>
            </div>
          ) : (
            <CourseReviews key={courseId} url={url} courseId={courseId} canReview={canReview} />
          )}
        </>
      )}
      {!course && <div className="lp-card"><LearningState {...courseRequest} /></div>}
    </div>
  );
}

function CourseReviews({ url, courseId, canReview }) {
  const [page, setPage] = useState(1);
  const reviews = useLearningResource(url + '/reviews?page=' + page + '&pageSize=10');
  return (
    <section className="lp-card lp-reviews">
      <div className="lp-section-heading">
        <div><h2>수강평</h2>{reviews.data && <p>전체 {reviews.data.totalCount}개</p>}</div>
        {canReview && <Link className="lp-button lp-primary" to={'/courses/' + courseId + '/review'}>내 수강평 작성·수정</Link>}
      </div>
      {reviews.data ? (
        <>
          {!reviews.data.items.length && <LearningState title="아직 등록된 수강평이 없어요." />}
          {reviews.data.items.map((review) => (
            <article className="lp-comment" key={review.id}>
              <div className="lp-comment-meta">
                <strong>{review.userName}</strong>
                <span className="lp-rating" aria-label={'5점 만점에 ' + review.rating + '점'}><Star size={15} aria-hidden="true" />{review.rating}.0</span>
                <time dateTime={review.updatedAt}>{learningDate(review.updatedAt)}</time>
              </div>
              <p>{review.content}</p>
            </article>
          ))}
          <LearningPagination page={page} totalCount={reviews.data.totalCount} pageSize={10} onChange={setPage} />
        </>
      ) : <LearningState {...reviews} />}
    </section>
  );
}
