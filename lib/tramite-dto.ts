import type {SiteTramiteDTO,SiteTramiteKind} from '@/app/actions/tramites';
import type {SiteTramiteFormField} from './site-tramites';
import {parseTramiteFormFields} from './site-tramites';
import type {TramiteConfig} from './tramite-types';
export function toTramiteDTO(row: {
  id: string;
  slug: string;
  title: string;
  areaSlug: string;
  need: string;
  imageUrl: string | null;
  summary: string;
  who: string;
  how: string;
  requirements: string;
  notes: string;
  notificationEmail: string | null;
  formFields: SiteTramiteFormField[];
  kind: SiteTramiteKind;
  typeConfig: TramiteConfig;
  published: boolean;
  publishedAt: Date | null;
  sortOrder: number;
  archivedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}): SiteTramiteDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    areaSlug: row.areaSlug,
    need: row.need,
    imageUrl: row.imageUrl,
    summary: row.summary,
    who: row.who,
    how: row.how,
    requirements: row.requirements,
    notes: row.notes,
    notificationEmail: row.notificationEmail,
    formFields: parseTramiteFormFields(row.formFields),
    kind: row.kind,
    typeConfig: row.typeConfig,
    published: row.published,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    sortOrder: row.sortOrder,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
