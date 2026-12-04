import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, Search, Star, Users, X } from 'lucide-react'
import { api } from '../../api/client.js'

const pageSize = 8
const people = new Intl.NumberFormat('ko-KR')

function CourseCard({ course }) {
  return (
    <Link className="course-card" to={'/courses/' + course.id}>
      <div className="course-cover" aria-hidden="true">
        {course.coverImageUrl && <img alt="" src={course.coverImageUrl} loading="lazy" />}
      </div>
      <div className="course-card-content">
        <h2>{course.title}</h2>
        <p>{course.instructorName}</p>
        <div className="course-meta">
          <span><Star className="rating-icon" size={16} fill="currentColor" aria-hidden="true" />
            <span className="sr-only">평점</span>
            {course.averageRating == null ? '평가 전' : Number(course.averageRating).toFixed(1)}
          </span>
          <span><Users size={16} aria-hidden="true" />
            <span className="sr-only">수강생</span>{people.format(course.studentCount)}명
          </span>
        </div>
      </div>
    </Link>
  )
}

function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null
  const first = Math.max(1, Math.min(page - 2, totalPages - 4))
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => first + i)

  return (
    <nav className="pagination" aria-label="강좌 목록 페이지">
      <button type="button" aria-label="이전 페이지" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={19} /></button>
      {pages.map((number) => (
        <button type="button" key={number} aria-current={page === number ? 'page' : undefined}
          aria-label={number + ' 페이지'} onClick={() => { if (page !== number) onChange(number) }}>
          {number}
        </button>
      ))}
      <button type="button" aria-label="다음 페이지" disabled={page >= totalPages} onClick={() => onChange(page + 1)}><ChevronRight size={19} /></button>
    </nav>
  )
}

function Popup() {
  const [popup, setPopup] = useState(null)
  const dialog = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    api('/api/popup', { signal: controller.signal }).then(({ popup }) => setPopup(popup)).catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (popup && !dialog.current.open) dialog.current.showModal()
  }, [popup])

  if (!popup) return null
  return (
    <dialog className="notice-dialog" ref={dialog} aria-labelledby="notice-title" onClose={() => setPopup(null)}>
      <div className="notice-heading"><h2 id="notice-title">공지사항</h2>
        <button aria-label="팝업 닫기" onClick={() => dialog.current.close()}><X size={21} /></button>
      </div>
      <img src={popup.imageUrl} alt="관리자가 등록한 공지 이미지" />
    </dialog>
  )
}

export default function CourseCatalog() {
  const [params, setParams] = useSearchParams()
  const keyword = params.get('keyword') || ''
  const searchBy = params.get('searchBy') === 'instructor' ? 'instructor' : 'title'
  const sort = params.get('sort') === 'rating' ? 'rating' : 'latest'
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1)
  const [keywordInput, setKeywordInput] = useState(keyword)
  const [searchInput, setSearchInput] = useState(searchBy)
  const [retry, setRetry] = useState(0)
  const filter = new URLSearchParams({ keyword, searchBy, sort, page, pageSize }).toString()
  const [response, setResponse] = useState(null)
  const result = response?.filter === filter && response.retry === retry ? response : null

  useEffect(() => setKeywordInput(keyword), [keyword])
  useEffect(() => setSearchInput(searchBy), [searchBy])
  useEffect(() => {
    const controller = new AbortController()
    api('/api/courses?' + filter, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResponse({ filter, retry, data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResponse({ filter, retry, error: error.message })
      })
    return () => controller.abort()
  }, [filter, retry])

  const data = result?.data
  const totalPages = Math.ceil((data?.totalCount ?? 0) / pageSize)
  const responseFilters = response ? new URLSearchParams(response.filter) : null
  const sameSearch = responseFilters?.get('keyword') === keyword && responseFilters.get('searchBy') === searchBy
  const paginationPages = sameSearch ? Math.ceil((response.data?.totalCount ?? 0) / pageSize) : totalPages

  useEffect(() => {
    if (data && page > Math.max(1, totalPages)) {
      setParams({ keyword, searchBy, sort, page: Math.max(1, totalPages) }, { replace: true })
    }
  }, [data, page, totalPages, keyword, searchBy, sort, setParams])

  function changeFilter(update) {
    setParams({ keyword, searchBy, sort, page: 1, ...update })
  }

  function submitSearch(event) {
    event.preventDefault()
    changeFilter({ keyword: keywordInput.trim(), searchBy: searchInput })
  }

  return (
    <section className="catalog page-shell" aria-labelledby="catalog-title">
      <div className="catalog-heading">
        <h1 id="catalog-title">전체 강좌</h1>
        <p>제목과 강의자 이름으로 원하는 강좌를 찾아보세요.</p>
      </div>
      <div className="catalog-controls">
        <form role="search" aria-label="강좌 검색" onSubmit={submitSearch}>
          <label className="select-control"><span className="sr-only">검색 기준</span>
            <select value={searchInput} onChange={(event) => setSearchInput(event.target.value)}>
              <option value="title">강좌 제목</option><option value="instructor">강의자</option>
            </select><ChevronDown size={16} aria-hidden="true" />
          </label>
          <label className="search-control"><Search size={19} aria-hidden="true" /><span className="sr-only">검색어</span>
            <input type="search" maxLength={120} placeholder="검색어 입력" value={keywordInput} onChange={(event) => setKeywordInput(event.target.value)} />
          </label>
          <button className="primary-button">검색</button>
        </form>
      </div>
      <div className="catalog-bar">
        <p role="status">{data ? '강좌 ' + people.format(data.totalCount) + '개' : '강좌 목록'}</p>
        <label className="select-control sort-control"><span className="sr-only">정렬 기준</span>
          <select value={sort} onChange={(event) => changeFilter({ sort: event.target.value })}>
            <option value="latest">최신순</option><option value="rating">평점순</option>
          </select><ChevronDown size={16} aria-hidden="true" />
        </label>
      </div>
      {!result && (
        <div className="course-grid" aria-label="강좌를 불러오는 중" role="status">
          {Array.from({ length: pageSize }, (_, i) => <div className="course-skeleton" key={i} aria-hidden="true" />)}
        </div>
      )}
      {result?.error && <div className="catalog-state" role="alert"><h2>강좌 목록을 불러오지 못했어요</h2>
        <p>{result.error}</p><button className="primary-button" onClick={() => setRetry(retry + 1)}>다시 시도</button></div>}
      {data?.items.length === 0 && <div className="catalog-state"><Search size={25} aria-hidden="true" />
        <h2>{keyword ? '검색 결과가 없어요' : '등록된 강좌가 없어요'}</h2>
        {keyword && <button className="primary-button" onClick={() => changeFilter({ keyword: '' })}>전체 강좌 보기</button>}</div>}
      {data?.items.length > 0 && <div className="course-grid">{data.items.map((course) => <CourseCard key={course.id} course={course} />)}</div>}
      <Pagination page={page} totalPages={paginationPages} onChange={(page) => changeFilter({ page })} />
      <Popup />
    </section>
  )
}
