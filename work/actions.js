const svg=(i)=>{
const spark='<path d="M13 4l1.6 4L19 10l-4.4 1.6L13 16l-1.5-4.4L7 10l4.5-2z" stroke="#f69f28" fill="#ffda36"/>'
const icons=[
 '<path d="M9 11h13M4 18h12m-9 7h6M11 33h10" stroke="#47b6ef" stroke-width="3"/>',
 '<path d="M11 31l-3 7m10-5-1 7m30-8 4 6" stroke="#f78c37" stroke-width="3"/>',
 '<path fill="#fb867c" stroke="#e46462" d="M45 5q-6-6-7 0 0 4 7 8 7-6 6-9-2-4-6 1Z"/>',
 spark+'<path d="M46 12l3-5m0 9 6-2m-6 7 6 2" stroke="#ff9c23" stroke-width="3"/>',
 '<path d="M9 24C4 3 40-3 50 14m-8-1 9 3 1-9" fill="none" stroke="#4facdd" stroke-width="3"/>'
]
return `<svg viewBox="0 0 62 46" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" stroke="#355678" stroke-width="2.2"><ellipse cx="31" cy="40" rx="18" ry="2.4" fill="#509bcb" opacity=".25" stroke="none"/>${icons[i]}<g transform="translate(${[35,31,30,30,30][i]} ${[24,17,25,24,26][i]}) rotate(${[-11,18,-7,6,131][i]})"><path d="M-14 10q-12-8-10 1t13 4" fill="#cde8fc"/><path d="M-19 5C-18-6-11-15 1-15S19-4 19 6C19 17 9 16 0 16S-21 16-19 5" fill="#fffefa"/><path d="M-16 6Q0 17 16 6Q16 14 1 14T-16 6" stroke="none" fill="#d6eafb"/><g fill="#ff9c98" stroke="none"><ellipse cx="-8" cy="1" rx="3.3" ry="2"/><ellipse cx="13" cy="1" rx="3" ry="2"/></g><path d="${i==2||i==3?'M-7-2q2-4 4 0M8-2q2-4 4 0':'M-5-3v1M10-3v1'}" stroke="#213650" stroke-width="2.8"/><path d="M1-1h3L2.5.4zm-2 3q2 2 3.5-.6Q4 4 6 2" fill="none" stroke-width="1.4"/><path d="${['M-12 4q-11 2-7 6t10-2','M-13 4q-11-9-9-1t9 7M16 3q8-7 7 0l-5 6','M-12 5q12-2 10 3t-10 0M15 5q-11-3-9 3t9 0','M-8 10Q2-1 3 6T-5 13M14 10Q4-1 3 6t8 7','M-12 4q5 11 8 6t-5-8'][i]}" fill="#fffcf1"/></g></svg>`
}
export const buttons={}
;[['dash','闪身','Shift'],['jump','蹦跳','空格'],['pat','拍肚皮','Q'],['clap','鼓掌','E'],['roll','翻滚','R']].forEach(([id,title,key],i)=>{
 let b=document.createElement('button');b.id=id;b.className='act';b.title=id==='jump'?'轻按小蹦，按住蓄力':title
 b.innerHTML=svg(i)+'<span>'+title+'<kbd>'+key+'</kbd></span>';buttons[id]=b
 document.querySelector('.actions').append(b)
})
