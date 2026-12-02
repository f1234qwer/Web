
import express from "express";
import path from "node:path";

import pool from "../db/pool.js";
import { requireAdmin } from "../middleware/auth.js";

import {
    createUpload,
    removeFile
} from "../middleware/upload.js";

const router = express.Router();

const UPLOAD_DIR =
    process.env.UPLOAD_DIR || "/uploads";

function sendError(res, status, code, message) {
    return res.status(status).json({
        error: { code, message }
    });
}

// 1. 공개 팝업 조회
// GET /api/popup

router.get("/popup", async (req, res) => {
    try {
        const [rows] = await pool.execute(
            `SELECT storage_key
             FROM popups
             WHERE id = 1 AND is_active = 1`
        );

        if (rows.length === 0) {
            return res.json({ popup: null });
        }

        return res.json({
            popup: {
                imageUrl: `/media/${rows[0].storage_key}`
            }
        });

    } catch (error) {
        console.error("팝업 조회 오류:", error);

        return sendError(
            res, 500, "INTERNAL_ERROR",
            "팝업 조회에 실패했습니다."
        );
    }
});

// 2. 팝업 등록 및 교체
// PUT /api/admin/popup

router.put(
    "/admin/popup",
    requireAdmin,
    createUpload("popup"),

    async (req, res) => {
        let connection;
        let committed = false;

        try {
            if (!req.file || req.file.size <= 0) {
                return sendError(
                    res, 400, "INVALID_FILE",
                    "이미지 파일을 선택해주세요."
                );
            }

            connection = await pool.getConnection();
            await connection.beginTransaction();

            const [rows] = await connection.execute(
                `SELECT storage_key
                 FROM popups
                 WHERE id = 1
                 FOR UPDATE`
            );

            const oldKey = rows[0]?.storage_key;

            const storageKey =
                `popups/${req.file.filename}`;

            await connection.execute(
                `INSERT INTO popups
                    (id, storage_key, original_name,
                     is_active, updated_at)
                 VALUES (1, ?, ?, 1, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE
                    storage_key = ?,
                    original_name = ?,
                    is_active = 1,
                    updated_at = CURRENT_TIMESTAMP`,
                [
                    storageKey,
                    req.file.originalname,
                    storageKey,
                    req.file.originalname
                ]
            );

            await connection.commit();
            committed = true;

            if (
                oldKey &&
                /^popups\/[a-f0-9-]{36}\.(png|jpg|jpeg)$/
                    .test(oldKey)
            ) {
                await removeFile(
                    path.join(UPLOAD_DIR, oldKey)
                );
            }

            return res.json({ ok: true });

        } catch (error) {
            console.error("팝업 등록 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "팝업 등록에 실패했습니다."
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

// 3. 팝업 비활성화
// DELETE /api/admin/popup

router.delete(
    "/admin/popup",
    requireAdmin,

    async (req, res) => {
        try {
            await pool.execute(
                `UPDATE popups
                 SET is_active = 0,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = 1`
            );

            return res.json({ ok: true });

        } catch (error) {
            console.error("팝업 비활성화 오류:", error);

            return sendError(
                res, 500, "INTERNAL_ERROR",
                "팝업 비활성화에 실패했습니다."
            );
        }
    }
);

export default router;
