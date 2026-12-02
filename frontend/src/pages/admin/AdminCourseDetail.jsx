
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./admin.css";

export default function AdminCourseDetail() {
    const { courseId } = useParams();

    const [course, setCourse] = useState(null);
    const [sectionTitle, setSectionTitle] = useState("");
    const [sectionOrder, setSectionOrder] = useState(1);

    const [sectionId, setSectionId] = useState("");
    const [lessonTitle, setLessonTitle] = useState("");
    const [lessonOrder, setLessonOrder] = useState(1);
    const [type, setType] = useState("video");
    const [file, setFile] = useState(null);

    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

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

    async function loadCourse() {
        try {
            const data = await request(
                `/api/courses/${courseId}`
            );

            setCourse(data);

        } catch (error) {
            setMessage(error.message);
        }
    }

    useEffect(() => {
        loadCourse();
    }, [courseId]);

    async function registerSection(event) {
        event.preventDefault();
        setBusy(true);

        try {
            await request(
                `/api/admin/courses/${courseId}/sections`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title: sectionTitle,
                        sortOrder: Number(sectionOrder)
                    })
                }
            );

            setSectionTitle("");
            setMessage("섹션이 등록되었습니다.");
            await loadCourse();

        } catch (error) {
            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    }

    async function registerLesson(event) {
        event.preventDefault();

        if (!sectionId || !file) {
            setMessage("섹션과 파일을 선택해주세요.");
            return;
        }

        const maxSize =
            (type === "video" ? 300 : 30) * 1024 * 1024;

        if (file.size <= 0 || file.size > maxSize) {
            setMessage("파일 크기를 확인해주세요.");
            return;
        }

        const form = event.currentTarget;
        const formData = new FormData();

        formData.append("title", lessonTitle);
        formData.append("type", type);
        formData.append("sortOrder", lessonOrder);
        formData.append("file", file);

        setBusy(true);

        try {
            await request(
                `/api/admin/sections/${sectionId}/lessons`,
                {
                    method: "POST",
                    body: formData
                }
            );

            setLessonTitle("");
            setFile(null);
            form.elements.file.value = "";
            setMessage("학습 항목이 등록되었습니다.");
            await loadCourse();

        } catch (error) {
            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    }

    async function replaceFile(lessonId, newFile) {
        if (!newFile) return;

        if (
            !newFile.name.toLowerCase().endsWith(".zip") ||
            newFile.size <= 0 ||
            newFile.size > 30 * 1024 * 1024
        ) {
            setMessage("30MiB 이하의 ZIP 파일을 선택해주세요.");
            return;
        }

        const formData = new FormData();
        formData.append("file", newFile);

        setBusy(true);

        try {
            await request(
                `/api/admin/lessons/${lessonId}/file`,
                {
                    method: "PUT",
                    body: formData
                }
            );

            setMessage("자료가 교체되었습니다.");
            await loadCourse();

        } catch (error) {
            setMessage(error.message);

        } finally {
            setBusy(false);
        }
    }

    if (!course) {
        return (
            <main className="admin-page">
                <p>{message || "불러오는 중..."}</p>
            </main>
        );
    }

    return (
        <main className="admin-page">
           <Link to="/admin/courses" className="admin-back-link">
                <span className="admin-back-icon" aria-hidden="true" />
                강좌 목록
            </Link>

            <header className="admin-heading">
                <h1>{course.title}</h1>
                <p>{course.instructorName}</p>
                <p>{course.description}</p>
            </header>

            <p className="admin-status" role="status">{message}</p>

            <form
                className="admin-card admin-form"
                onSubmit={registerSection}
            >
                <h2>섹션 등록</h2>

                <label className="admin-field">
                    <span>섹션명</span>
                    <input
                    placeholder="섹션명을 입력해주세요."
                    value={sectionTitle}
                    onChange={e => setSectionTitle(e.target.value)}
                    required
                />
                </label>

                <label className="admin-field">
                    <span>표시 순서</span>
                    <input
                    type="number"
                    min="1"
                    step="1"
                    value={sectionOrder}
                    onChange={e => setSectionOrder(e.target.value)}
                    required
                />
                </label>

                <button disabled={busy}>
                    섹션 등록
                </button>
            </form>

            <form
                className="admin-card admin-form"
                onSubmit={registerLesson}
            >
                <h2>영상 및 자료 등록</h2>

                <label className="admin-field">
                    <span>섹션 선택</span>
                    <select
                    value={sectionId}
                    onChange={e => setSectionId(e.target.value)}
                    required
                >
                    <option value="">선택해주세요</option>

                    {course.sections.map(section => (
                        <option
                            key={section.id}
                            value={section.id}
                        >
                            {section.title}
                        </option>
                    ))}
                </select>
                </label>

                <label className="admin-field">
                    <span>학습 항목명</span>
                    <input
                    placeholder="학습 항목명을 입력해주세요."
                    value={lessonTitle}
                    onChange={e => setLessonTitle(e.target.value)}
                    required
                />
                </label>

                <label className="admin-field">
                    <span>항목 유형</span>
                    <select
                    value={type}
                    onChange={e => {
                        setType(e.target.value);
                        setFile(null);
                    }}
                >
                    <option value="video">영상</option>
                    <option value="file">자료</option>
                </select>
                </label>

                <label className="admin-field">
                    <span>표시 순서</span>
                    <input
                    type="number"
                    min="1"
                    step="1"
                    value={lessonOrder}
                    onChange={e => setLessonOrder(e.target.value)}
                    required
                />
                </label>

                <label className="admin-field">
                    <span>{type === "video"
                        ? "MP4 영상 (최대 300MiB)"
                        : "ZIP 자료 (최대 30MiB)"}</span>
                    <input
                    key={type}
                    name="file"
                    type="file"
                    accept={type === "video" ? ".mp4" : ".zip"}
                    onChange={e => setFile(e.target.files[0])}
                    required
                />
                </label>

                <button disabled={busy}>
                    {busy ? "처리 중..." : "학습 항목 등록"}
                </button>
            </form>

            <section className="admin-card">
                <h2>등록된 학습 항목</h2>

                {course.sections.map(section => (
                    <div
                        className="admin-section"
                        key={section.id}
                    >
                        <h3>{section.title}</h3>

                        {section.lessons.map(lesson => (
                            <div
                                className="admin-lesson"
                                key={lesson.id}
                            >
                                <span>
                                    [{lesson.type === "video"
                                        ? "영상" : "자료"}]
                                    {" "}{lesson.title}
                                </span>

                                {lesson.type === "file" && (
                                    <label className="admin-replace">
                                        자료 교체
                                        <input
                                            type="file"
                                            accept=".zip"
                                            disabled={busy}
                                            onChange={e => {
                                                const selected =
                                                    e.target.files[0];

                                                e.target.value = "";

                                                replaceFile(
                                                    lesson.id,
                                                    selected
                                                );
                                            }}
                                        />
                                    </label>
                                )}
                            </div>
                        ))}
                    </div>
                ))}
            </section>
        </main>
    );
}
