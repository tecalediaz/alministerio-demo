import {AreaWorkspaceSelector} from './area-workspace-selector';
import type {AreaSection} from '@/lib/area-workspace';
/** Area selection only. Section links live in the area header. */
export function AreaNavigation({slug,active}:{slug:string;active:AreaSection;canEdit?:boolean}){
 return <AreaWorkspaceSelector section={active} areaSlug={slug} editable={active!=='tramites'}/>;
}
