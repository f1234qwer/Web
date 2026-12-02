
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./admin.css";

export default function AdminPopup() {
    const [popup, setPopup] = useState(null);
    const [file, setFile] = useState(null);
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function loadPopup() {
        try {
            const response = await fetch("/api/popup", {
                credentials: "include"
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message);
            }

            setPopup(data.popup);

        } catch (error) {
            setMessage(error.message || "팝업 조회 실패");
        }
    }

    useEffect(() => {
        loadPopup();
    }, []);

    async function registerPopup(event) {
        event.preventDefault();

        if (!file) return;

        if (
            file.size <= 0 ||
            file.size > 5 * 1024 * 1024
        ) {
            setMessage("5MiB 이하의 이미지를 선택해주세요.");
            return;
        }

        const form = event.currentTarget;
        const formData = new FormData();
        formData.append("file", file);

        setBusy(true);

        try {
            const response = await fetch(
                "/api/admin/popup",
                {
                    method: "PUT",
                    credentials: "include",
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message);
            }

            setFile(null);
            form.reset();
            setMessage("팝업이 등록되었습니다.");
            await loadPopup();

        } catch (error) {
            setMessage(error.message || "팝업 등록 실패");

        } finally {
            setBusy(false);
        }
    }

    async function deactivatePopup() {
        setBusy(true);

        try {
            const response = await fetch(
                "/api/admin/popup",
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error?.message);
            }

            setPopup(null);
            setMessage("팝업이 비활성화되었습니다.");

        } catch (error) {
            setMessage(error.message || "비활성화 실패");

        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="admin-page">
            <Link to="/admin" className="admin-back-link">
                <span className="admin-back-icon" aria-hidden="true" />
                관리자 메인으로
            </Link>

            <header className="admin-heading">
                <h1>팝업 관리</h1>
            </header>

            <section className="admin-card">
                <h2>현재 활성 팝업</h2>

                {popup ? (
                    <>
                        <img
                            className="admin-popup-image"
                            src={popup.imageUrl}
                            alt="현재 팝업"
                        />

                        <button
                            className="admin-danger"
                            onClick={deactivatePopup}
                            disabled={busy}
                        >
                            비활성화
                        </button>
                    </>
                ) : (
                    <p>활성화된 팝업이 없습니다.</p>
                )}
            </section>

            <form
                className="admin-card admin-form"
                onSubmit={registerPopup}
            >
                <h2>팝업 등록 및 교체</h2>

                <input
                    aria-label="팝업 이미지"
                    type="file"
                    accept=".png,.jpg,.jpeg"
                    onChange={e => setFile(e.target.files[0])}
                    required
                />

                <p>PNG, JPG, JPEG / 최대 5MiB</p>

                <button disabled={busy}>
                    {popup ? "팝업 교체" : "팝업 등록"}
                </button>
            </form>

            <p className="admin-status" role="status">{message}</p>
        </main>
    );
}
