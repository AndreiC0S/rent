import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { memoryStorage } from "multer";
import { requirePermission } from "./domain";
import { deleteStored, readStored, saveBuffer } from "./storage";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const KEY_PATTERN = /^[a-f0-9]{32}\.(jpg|png|webp)$/;

@Controller("docs/vehicle-images")
export class VehicleImages {
  @Delete(":key")
  async remove(@Req() req: Request, @Param("key") key: string) {
    requirePermission(req, "fleet.write");
    if (!KEY_PATTERN.test(key)) throw new NotFoundException();
    await deleteStored("images", key);
    return { ok: true };
  }

  @Post()
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  async upload(
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    requirePermission(req, "fleet.write");
    const ext = file && MIME_EXT[file.mimetype];
    if (!file || !ext)
      throw new BadRequestException("Încarcă o imagine JPEG, PNG sau WEBP de maximum 5MB.");
    const key = await saveBuffer("images", file.buffer, ext);
    return { key };
  }

  @Get(":key")
  async get(
    @Req() req: Request,
    @Param("key") key: string,
    @Res() res: Response,
  ) {
    requirePermission(req, "fleet.view");
    if (!KEY_PATTERN.test(key)) throw new NotFoundException();
    const ext = key.slice(key.lastIndexOf(".") + 1);
    const mime = Object.entries(MIME_EXT).find(([, e]) => e === "." + ext)?.[0];
    let buffer: Buffer;
    try {
      buffer = await readStored("images", key);
    } catch {
      throw new NotFoundException();
    }
    res.setHeader("Content-Type", mime || "application/octet-stream");
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.send(buffer);
  }
}
