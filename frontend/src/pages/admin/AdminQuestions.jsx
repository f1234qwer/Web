
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./admin.css";

export default function AdminQuestions() {
    const [courses, setCourses] = useState([]);
    const [courseId, setCourseId] = useState("");
    const [lessons, setLessons] = useState([]);
    const [lessonId, setLessonId] = useState("");
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({});
    const [message, setMessage] = useState("");

    const [coursePage, setCoursePage] = useState(1);
    const [courseTotal, setCourseTotal] = useState(0);

    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    async function request(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error?.message || "요청 실패"
            );
        }

        return data;
    }

    useEffect(() => {
        request(`/api/courses?page=${coursePage}&pageSize=8`)
            .then(data => {
                setCourses(data.items);
                setCourseTotal(data.totalCount);
            })
            .catch(error => setMessage(error.message));
    }, [coursePage]);

    useEffect(() => {
        let active = true;

        setLessons([]);
        setLessonId("");
        setQuestions([]);

        if (courseId) {
            request(`/api/courses/${courseId}`)
                .then(data => {
                    if (!active) return;

                    const videos = data.sections
                        .flatMap(section => section.lessons)
                        .filter(lesson => lesson.type === "video");

                    setLessons(videos);
                })
                .catch(error => {
                    if (active) setMessage(error.message);
                });
        }

        return () => { active = false; };
    }, [courseId]);

    async function loadQuestions() {
        if (!lessonId) return;

        const data = await request(
            `/api/lessons/${lessonId}/questions?page=${page}&pageSize=10`
        );

        setQuestions(data.items);
        setTotalCount(data.totalCount);

        setAnswers(
            Object.fromEntries(
                data.items.map(question => [
                    question.id,
                    question.answer?.content || ""
                ])
            )
        );
    }

    useEffect(() => {
        let active = true;

        setQuestions([]);

        if (lessonId) {
            request(
                `/api/lessons/${lessonId}/questions?page=${page}&pageSize=10`
            )
                .then(data => {
                    if (!active) return;

                    setQuestions(data.items);
                    setTotalCount(data.totalCount);

                    setAnswers(
                        Object.fromEntries(
                            data.items.map(question => [
                                question.id,
                                question.answer?.content || ""
                            ])
                        )
                    );
                })
                .catch(error => {
                    if (active) setMessage(error.message);
                });
        }

        return () => { active = false; };
    }, [lessonId, page]);

    async function submitAnswer(questionId) {
        const content = answers[questionId]?.trim();

        if (!content || content.length > 2000) {
            setMessage("답변은 1~2000자로 입력해주세요.");
            return;
        }

        try {
            await request(
                `/api/questions/${questionId}/answer`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ content })
                }
            );

            setMessage("답변이 저장되었습니다.");
            await loadQuestions();

        } catch (error) {
            setMessage(error.message);
        }
    }

    return (
        <main className="admin-page">
            <Link to="/admin" className="admin-back-link">
                <span className="admin-back-icon" aria-hidden="true" />
                관리자 메인으로
            </Link>

            <header className="admin-heading">
                <h1>질문 관리</h1>
            </header>

            <section className="admin-card admin-form">
                <label className="admin-field">
                    <span>강좌 선택</span>
                    <select
                    value={courseId}
                    onChange={e => setCourseId(e.target.value)}
                >
                    <option value="">강좌 선택</option>

                    {courses.map(course => (
                        <option
                            key={course.id}
                            value={course.id}
                        >
                            {course.title}
                        </option>
                    ))}
                </select>
                </label>

                <div className="admin-actions">
                    <button
                        disabled={coursePage === 1}
                        onClick={() => {
                            setCourseId("");
                            setCoursePage(coursePage - 1);
                        }}
                    >
                        이전 강좌 목록
                    </button>

                    <button
                        disabled={coursePage * 8 >= courseTotal}
                        onClick={() => {
                            setCourseId("");
                            setCoursePage(coursePage + 1);
                        }}
                    >
                        다음 강좌 목록
                    </button>
                </div>

                <label className="admin-field">
                    <span>영상 선택</span>
                    <select
                    value={lessonId}
                    onChange={e => {
                        setPage(1);
                        setLessonId(e.target.value);
                    }}
                >
                    <option value="">영상 선택</option>

                    {lessons.map(lesson => (
                        <option
                            key={lesson.id}
                            value={lesson.id}
                        >
                            {lesson.title}
                        </option>
                    ))}
                </select>
                </label>
            </section>

            <p className="admin-status" role="status">{message}</p>

            {questions.map(question => (
                <section
                    className="admin-card admin-form"
                    key={question.id}
                >
                    <h3>{question.userName}</h3>
                    <p>{question.content}</p>

                    <small className={question.answer ? "admin-badge is-answered" : "admin-badge"}>
                        {question.answer
                            ? "답변 완료"
                            : "미답변"}
                    </small>

                    <textarea
                        aria-label="답변"
                        maxLength={2000}
                        placeholder="답변을 입력해주세요."
                        value={answers[question.id] || ""}
                        onChange={e => setAnswers(previous => ({
                            ...previous,
                            [question.id]: e.target.value
                        }))}
                    />

                    <button
                        onClick={() => submitAnswer(question.id)}
                    >
                        {question.answer
                            ? "답변 수정"
                            : "답변 등록"}
                    </button>
                </section>
            ))}

            {lessonId && questions.length === 0 && (
                <p>등록된 질문이 없습니다.</p>
            )}

            {lessonId && (
                <div className="admin-actions">
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                    >
                        이전
                    </button>

                    <span>{page} 페이지</span>

                    <button
                        disabled={page * 10 >= totalCount}
                        onClick={() => setPage(page + 1)}
                    >
                        다음
                    </button>
                </div>
            )}
        </main>
    );
}
