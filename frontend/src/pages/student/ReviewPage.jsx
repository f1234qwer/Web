import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Star } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth.jsx';
import { BackLink, LearningState, useLearningLogin, useLearningResource } from './LearningUI.jsx';

const reviewLimit = 2000;

export default function ReviewPage() {
  const { courseId } = useParams();
  const { user, loading: authLoading } = useAuth();
  const loginUrl = useLearningLogin();
  const coursePath = '/courses/' + courseId;
  const reviewsPath = coursePath + '?tab=reviews';
  const course = useLearningResource('/api' + coursePath, user?.id);
  const canReview = user?.role === 'student' && course.data?.isEnrolled;
  const review = useLearningResource(canReview ? '/api' + coursePath + '/review/me' : null, user?.id);

  return (
    <div className="lp-shell lp-review-shell">
      <BackLink to={reviewsPath}>강좌 수강평</BackLink>
      <section className="lp-card lp-review-card">
        {(authLoading || course.loading) && <LearningState loading />}
        {course.error && <LearningState {...course} />}
        {!authLoading && course.data && (
          <>
            <div className="lp-review-heading">
              <p><BookOpen size={17} aria-hidden="true" />{course.data.title}</p>
              <h1>{review.data?.review ? '수강평 수정' : '수강평 작성'}</h1>
            </div>
            {!user && <div className="lp-inline-state"><p>로그인 후 수강평을 작성할 수 있어요.</p><Link className="lp-button lp-primary" to={loginUrl}>로그인</Link></div>}
            {user && !canReview && (
              <div className="lp-inline-state">
                <p>이 강좌에 등록한 수강자가 수강평을 작성할 수 있어요.</p>
                <Link className="lp-button lp-secondary" to={coursePath}>강좌 상세 보기</Link>
              </div>
            )}
            {canReview && (review.data
              ? <ReviewForm key={user.id + ':' + courseId} coursePath={coursePath} reviewsPath={reviewsPath} original={review.data.review} />
              : <LearningState {...review} />)}
          </>
        )}
      </section>
    </div>
  );
}

function ReviewForm({ coursePath, reviewsPath, original }) {
  const navigate = useNavigate();
  const [rating, setRating] = useState(original?.rating ?? 0);
  const [content, setContent] = useState(original?.content ?? '');
  const [status, setStatus] = useState({ pending: false, error: '' });

  async function submit(event) {
    event.preventDefault();
    if (status.pending) return;
    const text = content.trim();
    if (!rating || !text) {
      setStatus({ pending: false, error: '평점과 수강평을 입력해 주세요.' });
      return;
    }

    setStatus({ pending: true, error: '' });
    try {
      await api('/api' + coursePath + '/review', { method: 'PUT', body: { rating, content: text } });
      navigate(reviewsPath, { replace: true });
    } catch (error) {
      setStatus({ pending: false, error: error.message });
    }
  }

  return (
    <form className="lp-review-form" onSubmit={submit}>
      <fieldset className="lp-rating-fieldset">
        <legend>평점 선택</legend>
        <div className="lp-star-control">
          {[1, 2, 3, 4, 5].map((score) => (
            <label key={score} className={score <= rating ? 'is-filled' : ''}>
              <input type="radio" name="rating" value={score} checked={rating === score} required onChange={() => setRating(score)} />
              <Star size={28} strokeWidth={1.65} aria-hidden="true" />
              <span className="lp-visually-hidden">{score}점</span>
            </label>
          ))}
          <span className="lp-score" aria-live="polite">{rating ? rating + ' / 5' : '점수를 선택해 주세요'}</span>
        </div>
      </fieldset>
      <div className="lp-form-section">
        <label htmlFor="review-content">수강평</label>
        <textarea id="review-content" name="content" rows={7} required value={content} maxLength={reviewLimit}
          placeholder="강좌에서 배운 점이나 좋았던 부분을 작성해 주세요."
          aria-describedby="review-count" onChange={(event) => setContent(event.target.value)} />
        <p className="lp-char-count" id="review-count">{content.length.toLocaleString('ko-KR')} / 2,000자</p>
      </div>
      {status.error && <p className="lp-error" role="alert">{status.error}</p>}
      <div className="lp-review-actions">
        <Link className="lp-button lp-secondary" to={reviewsPath}>취소</Link>
        <button className="lp-button lp-primary" type="submit" disabled={status.pending}>
          {status.pending ? '저장 중…' : original ? '수정 완료' : '수강평 등록'}
        </button>
      </div>
    </form>
  );
}
