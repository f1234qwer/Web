import express from "express";
import pool from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

import multer from "multer";

import {
    uploadLesson,
    saveLessonFile,
    removeFile
} from "../middleware/upload.js";

import path from "node:path";
import { createUpload } from "../middleware/upload.js";

const router = express.Router();

// 모든 관리자 API에 관리자 권한 검사 적용
router.use(requireAdmin);

// 공통 오류 응답
function sendError(res, status, code, message) {
    return res.status(status).json({
        error: {
            code,
            message
        }
    });
}

// 1. 강좌 등록
// POST /api/admin/courses

router.post("/courses", async (req, res) => {
    try {
        const { title, instructorName, description } =
            req.body ?? {};

        // 입력값 검사
        if (
            typeof title !== "string" ||
            !title.trim() ||
            typeof instructorName !== "string" ||
            !instructorName.trim() ||
            typeof description !== "string" ||
            !description.trim()
        ) {
            return sendError(
                res,
                400,
                "INVALID_INPUT",
                "강좌명, 강사명, 설명을 모두 입력해주세요."
            );
        }

        // 로그인한 관리자 ID
        const adminId = req.session.user.id;

        // DB에 강좌 등록
        const [result] = await pool.execute(
            `INSERT INTO courses
            (title, instructor_name, description, created_by)
            VALUES (?, ?, ?, ?)`,
            [
                title.trim(),
                instructorName.trim(),
                description.trim(),
                adminId
            ]
        );

        return res.status(201).json({
            id: result.insertId
        });

    } catch (error) {
        console.error("강좌 등록 오류:", error);

        return sendError(
            res,
            500,
            "INTERNAL_ERROR",
            "강좌 등록 중 오류가 발생했습니다."
        );
    }
});


// 2. 섹션 등록
// POST /api/admin/courses/:courseId/sections

router.post("/courses/:courseId/sections", async (req, res) => {
    try {
        const courseId = Number(req.params.courseId);
        const { title, sortOrder } = req.body ?? {};

        // 강좌 ID 검사
        if (
            !Number.isSafeInteger(courseId) ||
            courseId <= 0
        ) {
            return sendError(
                res,
                400,
                "INVALID_INPUT",
                "올바르지 않은 강좌 ID입니다."
            );
        }

        // 섹션 입력값 검사
        if (
            typeof title !== "string" ||
            !title.trim() ||
            !Number.isSafeInteger(sortOrder) ||
            sortOrder <= 0
        ) {
            return sendError(
                res,
                400,
                "INVALID_INPUT",
                "섹션명과 올바른 순서를 입력해주세요."
            );
        }

        // 강좌 존재 여부 확인
        const [courses] = await pool.execute(
            "SELECT id FROM courses WHERE id = ?",
            [courseId]
        );

        if (courses.length === 0) {
            return sendError(
                res,
                404,
                "NOT_FOUND",
                "존재하지 않는 강좌입니다."
            );
        }

        // DB에 섹션 등록
        const [result] = await pool.execute(
            `INSERT INTO sections
            (course_id, title, sort_order)
            VALUES (?, ?, ?)`,
            [
                courseId,
                title.trim(),
                sortOrder
            ]
        );

        return res.status(201).json({
            id: result.insertId
        });

    } catch (error) {
        console.error("섹션 등록 오류:", error);

        return sendError(
            res,
            500,
            "INTERNAL_ERROR",
            "섹션 등록 중 오류가 발생했습니다."
        );
    }
});


// 3. 영상 및 자료 등록
// POST /api/admin/sections/:sectionId/lessons

router.post(
    "/sections/:sectionId/lessons",

    // 관리자 권한 검사는 기존 router.use(requireAdmin) 적용

    async (req, res, next) => {
        try {
            const sectionId = Number(req.params.sectionId);

            if (
                !Number.isSafeInteger(sectionId) ||
                sectionId <= 0
            ) {
                return sendError(
                    res, 400, "INVALID_INPUT",
                    "올바르지 않은 섹션 ID입니다."
                );
            }

            const [sections] = await pool.execute(
                "SELECT id FROM sections WHERE id = ?",
                [sectionId]
            );

            if (sections.length === 0) {
                return sendError(
                    res, 404, "NOT_FOUND",
                    "존재하지 않는 섹션입니다."
                );
            }

            next();

        } catch (error) {
            console.error("섹션 조회 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "섹션 조회 중 오류가 발생했습니다."
            );
        }
    },

    // 파일 업로드 및 오류 처리
    (req, res, next) => {
        uploadLesson(req, res, async (error) => {
            if (!error) {
                return next();
            }

            await removeFile(req.file?.path);

            if (error.code === "LIMIT_FILE_SIZE") {
                return sendError(
                    res, 400, "FILE_TOO_LARGE",
                    "최대 300MiB까지 업로드할 수 있습니다."
                );
            }

            if (
                error instanceof multer.MulterError ||
                error.code === "INVALID_FILE_TYPE"
            ) {
                return sendError(
                    res, 400, "INVALID_FILE",
                    "업로드 파일을 확인해주세요."
                );
            }

            console.error("업로드 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "파일 업로드 중 오류가 발생했습니다."
            );
        });
    },

    // 학습 항목 등록
    async (req, res) => {
        let savedFile = null;

        try {
            const sectionId = Number(req.params.sectionId);

            const { title, type, sortOrder } = req.body ?? {};

            const order = Number(sortOrder);

            if (
                typeof title !== "string" ||
                !title.trim() ||
                !["video", "file"].includes(type) ||
                !Number.isSafeInteger(order) ||
                order <= 0 ||
                !req.file
            ) {
                await removeFile(req.file?.path);

                return sendError(
                    res, 400, "INVALID_INPUT",
                    "제목, 유형, 순서 및 파일을 확인해주세요."
                );
            }

            // 파일 형식 및 크기 검사
            const extension = req.file.originalname
                .split(".")
                .pop()
                .toLowerCase();

            const expectedExtension =
                type === "video" ? "mp4" : "zip";

            const maxSize =
                (type === "video" ? 300 : 30)
                * 1024 * 1024;

            if (
                extension !== expectedExtension ||
                req.file.size <= 0 ||
                req.file.size > maxSize
            ) {
                await removeFile(req.file.path);

                return sendError(
                    res, 400, "INVALID_FILE",
                    "파일 형식 또는 용량이 올바르지 않습니다."
                );
            }

            // 최종 저장 위치로 이동
            savedFile = await saveLessonFile(
                req.file,
                type
            );

            // DB에 학습 항목 등록
            const [result] = await pool.execute(
                `INSERT INTO lessons
                (
                    section_id,
                    title,
                    type,
                    storage_key,
                    original_name,
                    mime_type,
                    size_bytes,
                    sort_order
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    sectionId,
                    title.trim(),
                    type,
                    savedFile.storageKey,
                    req.file.originalname,
                    savedFile.mimeType,
                    req.file.size,
                    order
                ]
            );

            return res.status(201).json({
                id: result.insertId
            });

        } catch (error) {
            // DB 등록 실패 시 저장된 파일 삭제
            await removeFile(
                savedFile?.filePath || req.file?.path
            );

            console.error("학습 항목 등록 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "학습 항목 등록 중 오류가 발생했습니다."
            );
        }
    }
);



// 4. 기존 ZIP 자료 교체
// PUT /api/admin/lessons/:lessonId/file

router.put(
    "/lessons/:lessonId/file",
    createUpload("file"),

    async (req, res) => {
        let connection;
        let committed = false;

        try {
            const lessonId = Number(req.params.lessonId);

            if (
                !Number.isSafeInteger(lessonId) ||
                lessonId <= 0 ||
                !req.file ||
                req.file.size <= 0
            ) {
                return sendError(
                    res, 400, "INVALID_INPUT",
                    "항목 ID와 파일을 확인해주세요."
                );
            }

            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [rows] = await connection.execute(
                `SELECT id, type, storage_key
                 FROM lessons
                 WHERE id = ?
                 FOR UPDATE`,
                [lessonId]
            );

            if (rows.length === 0) {
                return sendError(
                    res, 404, "NOT_FOUND",
                    "존재하지 않는 학습 항목입니다."
                );
            }

            const lesson = rows[0];

            if (lesson.type !== "file") {
                return sendError(
                    res, 400, "INVALID_TYPE",
                    "자료 항목만 교체할 수 있습니다."
                );
            }

            const storageKey =
                `materials/${req.file.filename}`;

            await connection.execute(
                `UPDATE lessons
                 SET storage_key = ?,
                     original_name = ?,
                     mime_type = ?,
                     size_bytes = ?
                 WHERE id = ?`,
                [
                    storageKey,
                    req.file.originalname,
                    "application/zip",
                    req.file.size,
                    lessonId
                ]
            );

            await connection.commit();
            committed = true;

            // DB 변경 성공 후 이전 파일 삭제
            if (
                /^materials\/[a-f0-9-]{36}\.zip$/
                    .test(lesson.storage_key)
            ) {
                await removeFile(
                    path.join(
                        process.env.UPLOAD_DIR || "/uploads",
                        lesson.storage_key
                    )
                );
            }

            return res.json({ ok: true });

        } catch (error) {
            console.error("자료 교체 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "자료 교체 중 오류가 발생했습니다."
            );

        } finally {
            if (connection) {
                try {
                    if (!committed) {
                        await connection.rollback();
                    }
                } finally {
                    connection.release();
                }
            }

            if (!committed) {
                await removeFile(req.file?.path);
            }
        }
    }
);


export default router;