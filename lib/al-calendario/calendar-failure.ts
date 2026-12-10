export type CalendarFailureCode='forbidden'|'invalid'|'unavailable';
/** Campo del formulario de evento al que corresponde un error de validación. */
export type CalendarEventField='startDate'|'startTime'|'endTime';
export type CalendarActionFailure={error:string;code?:CalendarFailureCode;field?:CalendarEventField};
/** Validation and service failures stay recoverable; only an explicit denial revokes the local view. */
export function calendarFailureEffect(failure:{error:string|null;code?:string}){
 const denied=failure.code==='forbidden';
 return {clearEvents:denied,blockMutations:denied,preserveDraft:true as const};
}
