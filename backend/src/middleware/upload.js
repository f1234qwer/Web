
import multer from "multer";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "/uploads";
const MiB = 1024 * 1024;

// 파일 종류별 업로드 규칙
const rules = {
    video: {
        folder: "videos",
        extensions: [".mp4"],
        maxSize: 300 * MiB
    },
    file: {
        folder: "materials",
        extensions: [".zip"],
        maxSize: 30 * MiB
    },
    popup: {
        folder: "popups",
        extensions: [".png", ".jpg", ".jpeg"],
        maxSize: 5 * MiB
    }
};

// 파일 삭제
export async function removeFile(filePath) {
    if (!filePath) return;

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("파일 삭제 실패:", error);
        }
    }
}

// 업로드 미들웨어 생성
export function createUpload(type) {
    const rule = rules[type];

    if (!rule) {
        throw new Error("지원하지 않는 업로드 유형입니다.");
    }

    const storage = multer.diskStorage({
        destination(req, file, callback) {
            const directory = path.join(
                UPLOAD_DIR,
                rule.folder
            );

            fs.mkdir(directory, { recursive: true })
                .then(() => callback(null, directory))
                .catch(callback);
        },

        filename(req, file, callback) {
            const extension = path
                .extname(file.originalname)
                .toLowerCase();

            callback(null, randomUUID() + extension);
        }
    });

    const upload = multer({
        storage,

        limits: {
            fileSize: rule.maxSize,
            files: 1,
            fields: 10,
            fieldSize: 64 * 1024
        },

        fileFilter(req, file, callback) {
            const extension = path
                .extname(file.originalname)
                .toLowerCase();

            if (!rule.extensions.includes(extension)) {
                const error = new Error(
                    "허용되지 않는 파일 형식입니다."
                );

                error.code = "INVALID_FILE_TYPE";

                return callback(error);
            }

            callback(null, true);
        }
    }).single("file");

    return (req, res, next) => {
        upload(req, res, async (error) => {
            if (!error) {
                return next();
            }

            await removeFile(req.file?.path);

            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    error: {
                        code: "FILE_TOO_LARGE",
                        message: `최대 ${rule.maxSize / MiB}MiB까지 업로드할 수 있습니다.`
                    }
                });
            }

            if (
                error instanceof multer.MulterError ||
                error.code === "INVALID_FILE_TYPE"
            ) {
                return res.status(400).json({
                    error: {
                        code: "INVALID_FILE",
                        message: "파일 형식 또는 업로드 조건을 확인해주세요."
                    }
                });
            }

            console.error("업로드 오류:", error);

            return res.status(500).json({
                error: {
                    code: "INTERNAL_ERROR",
                    message: "파일 업로드 중 오류가 발생했습니다."
                }
            });
        });
    };
}

// 파일 확장자에 따라 영상 또는 자료 업로드 선택
export function uploadLesson(req, res, next) {
    lessonUpload(req, res, next);
}

// multipart 필드 순서에 의존하지 않도록
// 영상과 자료를 공통 임시 폴더에 먼저 저장
const lessonStorage = multer.diskStorage({
    destination(req, file, callback) {
        const directory = path.join(UPLOAD_DIR, "temp");

        fs.mkdir(directory, { recursive: true })
            .then(() => callback(null, directory))
            .catch(callback);
    },

    filename(req, file, callback) {
        const extension = path
            .extname(file.originalname)
            .toLowerCase();

        callback(null, randomUUID() + extension);
    }
});

const lessonUpload = multer({
    storage: lessonStorage,

    limits: {
        fileSize: 300 * MiB,
        files: 1,
        fields: 10,
        fieldSize: 64 * 1024
    },

    fileFilter(req, file, callback) {
        const extension = path
            .extname(file.originalname)
            .toLowerCase();

        if (![".mp4", ".zip"].includes(extension)) {
            const error = new Error("허용되지 않는 파일 형식입니다.");
            error.code = "INVALID_FILE_TYPE";
            return callback(error);
        }

        callback(null, true);
    }
}).single("file");

// 업로드한 학습 항목 검증 및 최종 저장
export async function saveLessonFile(file, type) {
    if (!file || !["video", "file"].includes(type)) {
        throw new Error("파일 또는 항목 유형이 올바르지 않습니다.");
    }

    const rule = rules[type];

    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    if (!rule.extensions.includes(extension)) {
        throw new Error("항목 유형과 파일 형식이 일치하지 않습니다.");
    }

    if (file.size <= 0 || file.size > rule.maxSize) {
        throw new Error(
            `파일은 비어 있지 않아야 하며 최대 ${rule.maxSize / MiB}MiB까지 가능합니다.`
        );
    }

    const directory = path.join(UPLOAD_DIR, rule.folder);

    await fs.mkdir(directory, { recursive: true });

    const destination = path.join(directory, file.filename);

    await fs.rename(file.path, destination);

    return {
        storageKey: `${rule.folder}/${file.filename}`,
        filePath: destination,
        mimeType: type === "video"
            ? "video/mp4"
            : "application/zip"
    };
}
