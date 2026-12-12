const icons=[
 // dash
 '<path d="M5 10h11M3 16h14M7 22h8" stroke="#7dd3fc"/><path d="M18 9l6 7-6 7" stroke="#fff"/>',
 // jump
 '<path d="M14 23V7m-6 6 6-6 6 6" stroke="#fde68a"/><path d="M7 25h14" stroke="#fff" opacity=".65"/>',
 // pat
 '<circle cx="14" cy="16" r="8" stroke="#fff"/><path d="M11 15.5c.8 1.4 2.2 1.4 3 0 .8 1.4 2.2 1.4 3 0" stroke="#fda4af"/><path d="M14 4v2.5M6 7l1.8 1.8M22 7l-1.8 1.8" stroke="#fde68a"/>',
 // clap
 '<path d="M14 4l1.4 3.6L19 9l-3.6 1.4L14 14l-1.4-3.6L9 9l3.6-1.4z" fill="#fde68a" stroke="#fde68a"/><path d="M7 19c2-2.2 4.5-2.2 7 0 2.5-2.2 5-2.2 7 0" stroke="#fff"/><path d="M9 23c1.6-1.3 3.4-1.3 5 0 1.6-1.3 3.4-1.3 5 0" stroke="#bae6fd"/>',
 // roll
 '<path d="M21 15a7.5 7.5 0 1 1-2.1-5.2" stroke="#7dd3fc"/><path d="M19 5.5v4.8h-4.8" stroke="#fff"/>'
]
export const buttons={}
;[['dash','闪身','Shift'],['jump','蹦跳','空格'],['pat','拍肚皮','Q'],['clap','鼓掌','E'],['roll','翻滚','R']].forEach(([id,title,key],i)=>{
 let b=document.createElement('button');b.id=id;b.className='act';b.title=id==='jump'?'轻按小蹦，按住蓄力大跳':title
 b.innerHTML=`<svg viewBox="0 0 28 28" aria-hidden="true">${icons[i]}</svg><span>${title}<kbd>${key}</kbd></span>`
 buttons[id]=b
 document.querySelector('.actions').append(b)
})
