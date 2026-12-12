// The top edge, water mask and knockout test share a mirror-symmetric outline.
export const edgeGLSL='5.25+.070*cos(a*4.)+.056*cos(a*8.)+.036*cos(a*14.)'
export function floeRadius(a){
 return 5.25+.070*Math.cos(a*4)+.056*Math.cos(a*8)+.036*Math.cos(a*14)
}
export const MAX_POWER=100
export function gainForHit(speed,impact){
 return Math.min(48,12+speed*3.0+impact*8)
}
export function knockback(closing,roll1,roll2,hold1,hold2){
 const w1=(roll1?2.1:1)*(hold1?.72:1)
 const w2=(roll2?2.1:1)*(hold2?.72:1)
 const base=Math.max(2.1,closing*1.54)
 if(roll1&&roll2)return [closing*.5+3.55,closing*.5+3.55]
 return [base*w2/(w1+w2)+(roll2?4.5:0),base*w1/(w1+w2)+(roll1?4.5:0)]
}
