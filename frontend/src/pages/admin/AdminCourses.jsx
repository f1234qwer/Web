
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./admin.css";

export default function AdminCourses() {
    const [courses, setCourses] = useState([]);
    const [title, setTitle] = useState("");
    const [instructorName, setInstructorName] = useState("");
    const [description, setDescription] = useState("");
    const [message, setMessage] = useState("");
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    async function loadCourses(currentPage = page) {
        try {
            const response = await fetch(
                `/api/courses?page=${currentPage}&pageSize=8&sort=latest`,
                { credentials: "include" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message);
            }

            setCourses(data.items);
            setTotalCount(data.totalCount);

        } catch (error) {
            setMessage(error.message || "강좌 조회 실패");
        }
    }

    useEffect(() => {
        loadCourses(page);
    }, [page]);

    async function registerCourse(event) {
        event.preventDefault();

        try {
            const response = await fetch(
                "/api/admin/courses",
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title,
                        instructorName,
                        description
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message);
            }

            setTitle("");
            setInstructorName("");
            setDescription("");
            setMessage("강좌가 등록되었습니다.");
            setPage(1);
            await loadCourses(1);

        } catch (error) {
            setMessage(error.message || "강좌 등록 실패");
        }
    }

    return (
        <main className="admin-page">
            <Link to="/admin" className="admin-back-link">
                <span className="admin-back-icon" aria-hidden="true" />
                관리자 메인으로
            </Link>

            <header className="admin-heading">
                <h1>강좌 관리</h1>
            </header>

            <form
                className="admin-card admin-form"
                onSubmit={registerCourse}
            >
                <h2>새 강좌 등록</h2>

                <label className="admin-field">
                    <span>강좌명</span>
                    <input
                    placeholder="강좌명을 입력해주세요."
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    required
                />
                </label>

                <label className="admin-field">
                    <span>강사명</span>
                    <input
                    placeholder="강사명을 입력해주세요."
                    value={instructorName}
                    onChange={e => setInstructorName(e.target.value)}
                    required
                />
                </label>

                <label className="admin-field">
                    <span>강좌 설명</span>
                    <textarea
                    placeholder="강좌에 대한 설명을 입력해주세요."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    required
                />
                </label>

                <button type="submit">강좌 등록</button>
            </form>

            <p className="admin-status" role="status">{message}</p>

            <section className="admin-card">
                <h2>등록된 강좌</h2>

                <div className="admin-table-scroll">
                <table className="admin-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>강좌명</th>
                            <th>강사명</th>
                            <th>수강생</th>
                            <th>관리</th>
                        </tr>
                    </thead>

                    <tbody>
                        {courses.map(course => (
                            <tr key={course.id}>
                                <td>{course.id}</td>
                                <td>{course.title}</td>
                                <td>{course.instructorName}</td>
                                <td>{course.studentCount}</td>
                                <td>
                                    <Link
                                        to={`/admin/courses/${course.id}`}
                                    >
                                        상세 관리
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                </div>

                {courses.length === 0 && (
                    <p>등록된 강좌가 없습니다.</p>
                )}

                <div className="admin-actions">
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                    >
                        이전
                    </button>

                    <span>{page} 페이지</span>

                    <button
                        disabled={page * 8 >= totalCount}
                        onClick={() => setPage(page + 1)}
                    >
                        다음
                    </button>
                </div>
            </section>
        </main>
    );
}
