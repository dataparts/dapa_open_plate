import { Router, Request, Response, NextFunction } from "express";
import { createPlate } from "./plateService";
import { savePlate, getPlate } from "./db";
import {
    validateFileNameInput,
    decodeFileName,
    validateOpenPlateName,
    SPEC_VERSION
} from "./engine";
import authRouter from "./auth/authRouter";
import historyRouter from "./history/historyRouter";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: string): boolean {
    return UUID_REGEX.test(id);
}

function errorResponse(code: string, message: string) {
    return {
        error: {
            code,
            message
        }
    };
}

const router = Router();

// Phase 4: Mount Authentication and History API routes
router.use(authRouter);
router.use(historyRouter);

router.get("/health", (_req: Request, res: Response): void => {
    res.status(200).json({ status: "ok" });
});

/**
 * @openapi
 * /api/v1/plate:
 *   post:
 *     summary: Generate a standardized Open Plate filename
 *     description: Takes a raw filename, generates a standardized filename, stores it, and returns its UUID.
 *     tags:
 *       - Plate
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fileName
 *             properties:
 *               fileName:
 *                 type: string
 *                 example: google chrome passwords.csv
 *     responses:
 *       201:
 *         description: Plate created successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   example: 550e8400-e29b-41d4-a716-446655440000
 *                 generatedName:
 *                   type: string
 *                   example: ticket_train_ENG_2026_12_18.pdf
 *                 specVersion:
 *                   type: string
 *                   example: "3.0"
 *       400:
 *         description: Invalid request.
 *       500:
 *         description: Internal server error.
 */
router.post(
    "/api/v1/plate",
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            const { fileName } = req.body;

            if (typeof fileName === "undefined") {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            if (typeof fileName !== "string") {
                res.status(400).json(errorResponse("INVALID_FIELD_TYPE", "fileName must be a string"));
                return;
            }

            if (fileName.trim().length === 0) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            try {
                validateFileNameInput(fileName);
            } catch {
                res.status(400).json(errorResponse("INVALID_FILE_NAME", "fileName is invalid"));
                return;
            }

            const plate = createPlate(fileName);

            await savePlate(plate, fileName);

            res.status(201).json({
                id: plate.id,
                generatedName: plate.generatedName,
                specVersion: SPEC_VERSION
            });
        } catch (err) {
            next(err);
        }
    }
);

/**
 * @openapi
 * /api/v1/plate/decode:
 *   post:
 *     summary: Decode a standardized Open Plate filename
 *     description: Decodes an OpenPlate filename into its constituent parts (place, persona, purpose, extras, language, date, extension).
 *     tags:
 *       - Plate
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fileName
 *             properties:
 *               fileName:
 *                 type: string
 *                 example: train_ticket_usen_2026_11_24.pdf
 *     responses:
 *       200:
 *         description: Filename decoded successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 specVersion:
 *                   type: string
 *                   example: "2.0"
 *                 decoded:
 *                   type: object
 *                   properties:
 *                     place:
 *                       type: string
 *                     persona:
 *                       type: string
 *                     purpose:
 *                       type: string
 *                     extras:
 *                       type: array
 *                       items:
 *                         type: string
 *                     language:
 *                       type: string
 *                     date:
 *                       type: object
 *                       properties:
 *                         raw:
 *                           type: string
 *                         year:
 *                           type: integer
 *                         month:
 *                           type: integer
 *                         day:
 *                           type: integer
 *                     extension:
 *                       type: string
 *       400:
 *         description: Invalid filename or request.
 *       500:
 *         description: Internal server error.
 */
router.post(
    "/api/v1/plate/decode",
    (req: Request, res: Response, next: NextFunction): void => {
        try {
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            const { fileName } = req.body;

            if (typeof fileName === "undefined") {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            if (typeof fileName !== "string") {
                res.status(400).json(errorResponse("INVALID_FIELD_TYPE", "fileName must be a string"));
                return;
            }

            if (fileName.trim().length === 0) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            const decoded = decodeFileName(fileName);
            if (!decoded) {
                res.status(400).json(errorResponse("INVALID_PLATE_NAME", "Filename is not a valid OpenPlate name"));
                return;
            }

            res.status(200).json({
                specVersion: SPEC_VERSION,
                decoded
            });
        } catch (err) {
            next(err);
        }
    }
);

/**
 * @openapi
 * /api/v1/plate/validate:
 *   post:
 *     summary: Validate a candidate Open Plate filename
 *     description: Checks if a filename conforms to the OpenPlate standard and returns validation status and any error reasons.
 *     tags:
 *       - Plate
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fileName
 *             properties:
 *               fileName:
 *                 type: string
 *                 example: train_ticket_usen_2026_11_24.pdf
 *     responses:
 *       200:
 *         description: Validation performed successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 specVersion:
 *                   type: string
 *                   example: "2.0"
 *                 isValid:
 *                   type: boolean
 *                 errors:
 *                   type: array
 *                   items:
 *                     type: string
 *                 decoded:
 *                   type: object
 *       400:
 *         description: Malformed request payload.
 *       500:
 *         description: Internal server error.
 */
router.post(
    "/api/v1/plate/validate",
    (req: Request, res: Response, next: NextFunction): void => {
        try {
            if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            const { fileName } = req.body;

            if (typeof fileName === "undefined") {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            if (typeof fileName !== "string") {
                res.status(400).json(errorResponse("INVALID_FIELD_TYPE", "fileName must be a string"));
                return;
            }

            if (fileName.trim().length === 0) {
                res.status(400).json(errorResponse("MISSING_FIELD", "fileName is required"));
                return;
            }

            const result = validateOpenPlateName(fileName);

            res.status(200).json({
                specVersion: SPEC_VERSION,
                isValid: result.isValid,
                errors: result.errors,
                decoded: result.decoded
            });
        } catch (err) {
            next(err);
        }
    }
);

/**
 * @openapi
 * /api/v1/plate/{id}:
 *   get:
 *     summary: Retrieve a stored Open Plate record
 *     description: Returns a previously generated plate using its UUID.
 *     tags:
 *       - Plate
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: UUID of the stored plate.
 *     responses:
 *       200:
 *         description: Plate retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                 rawName:
 *                   type: string
 *                 generatedName:
 *                   type: string
 *                 createdAt:
 *                   type: string
 *                   format: date-time
 *       400:
 *         description: Invalid plate id.
 *       404:
 *         description: Plate not found.
 *       500:
 *         description: Internal server error.
 */
router.get(
    "/api/v1/plate/:id",
    (req: Request, res: Response, next: NextFunction): void => {
        try {
            const id = req.params.id;

            if (!id || typeof id !== "string" || !isValidUuid(id)) {
                res.status(400).json(errorResponse("INVALID_PLATE_ID", "Invalid plate id"));
                return;
            }

            const plate = getPlate(id);

            if (!plate) {
                res.status(404).json(errorResponse("PLATE_NOT_FOUND", "Plate not found"));
                return;
            }

            res.json(plate);
        } catch (err) {
            next(err);
        }
    }
);

export default router;
