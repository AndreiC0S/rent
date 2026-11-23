import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { memoryStorage } from "multer";
import { actor, requirePermission } from "./domain";
import { DocumentsService } from "./documents.service";
import { CreateTemplateDto } from "./dto/create-template.dto";
import { GenerateContractDto } from "./dto/generate-contract.dto";
import { ListContractsDto } from "./dto/list-contracts.dto";
import { PreviewContractDto } from "./dto/preview-contract.dto";
import { SaveTemplateContentDto } from "./dto/save-template-content.dto";
import { UpdateTemplateDto } from "./dto/update-template.dto";

@Controller("docs")
export class Documents {
  constructor(private readonly documents: DocumentsService) {}

  @Get("templates")
  listTemplates(@Req() req: Request) {
    requirePermission(req, "documents.view");
    return this.documents.listTemplates();
  }

  @Get("templates/variables")
  catalog(@Req() req: Request) {
    requirePermission(req, "documents.view");
    return this.documents.catalog();
  }

  @Get("templates/:id")
  getTemplate(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "documents.view");
    return this.documents.getTemplate(id);
  }

  @Post("templates")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
    }),
  )
  createTemplate(
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: CreateTemplateDto,
  ) {
    requirePermission(req, "documents.write");
    return this.documents.createTemplate(body, file, actor(req).id);
  }

  @Put("templates/:id/content")
  saveContent(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: SaveTemplateContentDto,
  ) {
    requirePermission(req, "documents.write");
    return this.documents.saveContent(id, body, actor(req).id);
  }

  @Patch("templates/:id")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
    }),
  )
  updateTemplate(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: UpdateTemplateDto,
  ) {
    requirePermission(req, "documents.write");
    if (id < 1) throw new BadRequestException("Template invalid.");
    return this.documents.updateTemplate(id, body, file, actor(req).id);
  }

  @Delete("templates/:id")
  deleteTemplate(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
  ) {
    requirePermission(req, "documents.write");
    return this.documents.deleteTemplate(id);
  }

  @Get("templates/:id/download")
  async downloadTemplate(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    requirePermission(req, "documents.view");
    const file = await this.documents.downloadTemplate(id);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(file.filename)}"`,
    );
    res.send(file.buffer);
  }

  @Post("contracts/preview")
  preview(@Req() req: Request, @Body() body: PreviewContractDto) {
    requirePermission(req, "documents.view");
    return this.documents.preview(body);
  }

  @Post("contracts")
  generate(@Req() req: Request, @Body() body: GenerateContractDto) {
    requirePermission(req, "documents.write");
    return this.documents.generate(body, actor(req).id);
  }

  @Get("contracts")
  listContracts(@Req() req: Request, @Query() query: ListContractsDto) {
    requirePermission(req, "documents.view");
    return this.documents.listContracts(query);
  }

  @Get("contracts/:id/download")
  async downloadContract(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    requirePermission(req, "documents.view");
    const file = await this.documents.downloadContract(id);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(file.filename)}"`,
    );
    res.send(file.buffer);
  }

  @Delete("contracts/:id")
  deleteContract(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
  ) {
    requirePermission(req, "documents.write");
    return this.documents.deleteContract(id);
  }
}
