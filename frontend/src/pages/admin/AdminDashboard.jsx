
import React from "react";
import { Link } from "react-router-dom";
import "./admin.css";

export default function AdminDashboard() {
    return (
        <main className="admin-page">
            <header className="admin-heading">
                <h1>관리자 대시보드</h1>
                <p className="admin-description">
                    강좌 및 학습 콘텐츠를 관리합니다.
                </p>
            </header>

            <div className="admin-grid">
                <section className="admin-card">
                    <h2>강좌 관리</h2>
                    <p>강좌와 섹션을 등록합니다.</p>
                    <Link to="/admin/courses">
                        관리하기
                    </Link>
                </section>

                <section className="admin-card">
                    <h2>영상 및 자료 관리</h2>
                    <p>학습 영상과 ZIP 자료를 관리합니다.</p>
                    <Link to="/admin/courses">
                        관리하기
                    </Link>
                </section>

                <section className="admin-card">
                    <h2>팝업 관리</h2>
                    <p>메인 화면의 팝업을 관리합니다.</p>
                    <Link to="/admin/popup">
                        관리하기
                    </Link>
                </section>

                <section className="admin-card">
                    <h2>질문 관리</h2>
                    <p>수강자의 질문에 답변합니다.</p>
                    <Link to="/admin/questions">
                        관리하기
                    </Link>
                </section>
            </div>
        </main>
    );
}
