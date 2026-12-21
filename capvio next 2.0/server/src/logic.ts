const critical=/exposed wire|electrocution|open manhole|collapsed|fire|sewage overflow|live wire|accident|injur|dangerous/i;
const high=/hospital|school|blocked|flood|overflow|broken|unsafe|traffic|leak|pothole/i;
export function evaluate(title:string, description:string, category:string, supporters=1){
 const s=(title+' '+description).toLowerCase();
 let score=category==='Public Safety'?55:category==='Water & Drainage'?40:category==='Road & Potholes'?38:30;
 let factor='Category impact';
 if(critical.test(s)){score+=42;factor='Urgent hazard terms in report';}
 else if(high.test(s)){score+=23;factor='Potential public disruption';}
 score+=Math.min(12,(supporters-1)*4);
 score=Math.min(100,score);
 return {score,priority:score>=85?'Critical':score>=65?'High':score>=40?'Medium':'Low',reason:`Rule-based triage: ${factor}; ${supporters} linked report(s). Requires human review.`};
}
export function haversine(a:{lat?:number,lng?:number},b:{lat?:number,lng?:number}){
 if(!Number.isFinite(a.lat)||!Number.isFinite(b.lat)||!Number.isFinite(a.lng)||!Number.isFinite(b.lng))return Infinity;
 const r=Math.PI/180,dl=((b.lat!)-(a.lat!))*r,dg=((b.lng!)-(a.lng!))*r;
 const x=Math.sin(dl/2)**2+Math.cos(a.lat!*r)*Math.cos(b.lat!*r)*Math.sin(dg/2)**2;
 return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
}
