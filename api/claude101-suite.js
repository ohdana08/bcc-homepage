// Claude 101·운영 도구 API 묶음 — Vercel Hobby 함수 수 제한 안에서 여러 기능을 한 함수로 처리한다.
// (손님용 회원·결제 기능은 2026-11-12 제거. 실습팩 판매는 그로블 링크로만 한다.)
import publicSample from '../lib/claude101-api/public-sample.js';
import documentMate from '../lib/document-mate/handler.js';
import { handleProjectInstruction } from '../lib/project-instruction/handler.js';
import { loadPrivateSajuHtml } from '../lib/saju-preview/load.js';
import { handleSajuAdmin } from '../lib/saju-preview/handler.js';
import { handleProjectInstructionUsage } from '../lib/project-instruction/telemetry-handler.js';

import { handleLectureOperations } from '../lib/lecture-operations.js';
import { handleLectureDesk } from '../lib/lecture-desk.js';
import { handleLectureRequest } from '../lib/lecture-request.js';
import { handleLectureRequestAttachments } from '../lib/lecture-request-attachments.js';
import { handleToolLeads } from '../lib/tool-leads.js';
import { handleDdakfitRecommendations } from '../lib/ddakfit-recommendations.js';

import { handleInquiryNotifications } from '../lib/inquiry-notifications.js';

import { handleMentoringAdmin } from '../lib/mentoring-admin.js';

import { classroomEntry } from '../lib/classroom-entry.js';
import { classroomPreview } from '../lib/classroom-preview.js';

import {abcPace} from '../lib/abc-pace.js';
import { handleZoo } from '../lib/zoo-api.js';
import { handleGeoFunnel } from '../lib/geo-check/funnel.js';
const HANDLERS = {
  'geo-funnel': handleGeoFunnel,
  zoo: handleZoo,
  'abc-pace': abcPace,
  'classroom-preview': classroomPreview,
  'classroom-entry': classroomEntry,
  'mentoring-admin': handleMentoringAdmin,
  'lecture-desk': handleLectureDesk,
  'inquiry-notifications': handleInquiryNotifications,
  'ddakfit-recommendations': handleDdakfitRecommendations,
  'lecture-operations': handleLectureOperations,
  'lecture-request': handleLectureRequest,
  'lecture-request-attachments': handleLectureRequestAttachments,
  'public-sample': publicSample,
  'document-mate': documentMate,
  'project-instruction': handleProjectInstruction,
  'saju-admin': (req, res) => handleSajuAdmin(req, res, { loadHtml: loadPrivateSajuHtml }),
  'project-instruction-usage': handleProjectInstructionUsage,
  'tool-leads': handleToolLeads,
};

export default async function handler(req, res) {
  const handle = HANDLERS[String(req.query?.fn || '')];
  if (!handle) return res.status(404).json({ error: 'not found' });
  return handle(req, res);
}
