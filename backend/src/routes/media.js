
import express from "express";
import pool from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

function sendError(res, status, code, message) {
    return res.status(status).json({
        error: { code, message }
    });
}

function validKey(folder, filename) {
    const uuid =
        "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";

    const extensions = {
        videos: "mp4",
        materials: "zip",
        popups: "png|jpg|jpeg"
    };

    if (!Object.hasOwn(extensions, folder)) {
        return false;
    }

    const pattern = new RegExp(
        `^${uuid}\\.(${extensions[folder]})$`
    );

    return pattern.test(filename);
}

// 활성 팝업은 로그인 없이 접근 가능
router.get("/popups/:filename", async (req, res) => {
    try {
        const { filename } = req.params;

        if (!validKey("popups", filename)) {
            return sendError(
                res, 404, "NOT_FOUND",
                "파일이 존재하지 않습니다."
            );
        }

        const storageKey = `popups/${filename}`;

        const [rows] = await pool.execute(
            `SELECT id
             FROM popups
             WHERE id = 1
               AND is_active = 1
               AND storage_key = ?`,
            [storageKey]
        );

        if (rows.length === 0) {
            return sendError(
                res, 404, "NOT_FOUND",
                "활성 팝업이 아닙니다."
            );
        }

        res.setHeader("Cache-Control", "no-store");

        res.setHeader(
            "X-Accel-Redirect",
            `/protected-media/${storageKey}`
        );

        return res.end();

    } catch (error) {
        console.error(error);

        return sendError(
            res, 500, "INTERNAL_ERROR",
            "파일 조회에 실패했습니다."
        );
    }
});

// 영상 및 자료 접근 검사
router.get(
    "/:folder/:filename",
    requireAuth,

    async (req, res) => {
        try {
            const { folder, filename } = req.params;

            if (
                !["videos", "materials"].includes(folder) ||
                !validKey(folder, filename)
            ) {
                return sendError(
                    res, 404, "NOT_FOUND",
                    "파일이 존재하지 않습니다."
                );
            }

            const storageKey = `${folder}/${filename}`;

            const [rows] = await pool.execute(
                `SELECT
                    l.storage_key,
                    l.original_name,
                    l.mime_type,
                    s.course_id
                 FROM lessons l
                 JOIN sections s
                    ON l.section_id = s.id
                 WHERE l.storage_key = ?`,
                [storageKey]
            );

            if (rows.length === 0) {
                return sendError(
                    res, 404, "NOT_FOUND",
                    "등록되지 않은 파일입니다."
                );
            }

            const lesson = rows[0];

            // 공통 인증 코드의 세션 형식 사용 예정
            const user = req.session.user;

            if (user.role !== "admin") {
                // 통합 시 팀원의 공통 수강 검사 함수로 교체
                const [enrollments] = await pool.execute(
                    `SELECT id
                     FROM enrollments
                     WHERE user_id = ?
                       AND course_id = ?`,
                    [user.id, lesson.course_id]
                );

                if (enrollments.length === 0) {
                    return sendError(
                        res, 403, "FORBIDDEN",
                        "수강 등록이 필요한 강좌입니다."
                    );
                }
            }

            if (folder === "materials") {
                const encodedName = encodeURIComponent(
                    lesson.original_name
                ).replace(
                    /['()*]/g,
                    c => "%" + c.charCodeAt(0)
                        .toString(16).toUpperCase()
                );

                res.setHeader(
                    "Content-Disposition",
                    `attachment; filename="material.zip"; filename*=UTF-8''${encodedName}`
                );
            }

            res.setHeader("Cache-Control", "private, no-store");

            res.setHeader(
                "Content-Type",
                folder === "videos"
                    ? "video/mp4"
                    : "application/zip"
            );

            res.setHeader(
                "X-Accel-Redirect",
                `/protected-media/${lesson.storage_key}`
            );

            return res.end();

        } catch (error) {
            console.error("파일 접근 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "파일 접근 중 오류가 발생했습니다."
            );
        }
    }
);

export default router;
