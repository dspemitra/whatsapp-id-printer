import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PDFDocument} from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
import './style.css';

const PRESETS = {'Aadhaar / ID card': {w:85.6,h:54, ratio:85.6/54}};
const uid=()=>Math.random().toString(36).slice(2,10);
function App(){
 const [items,setItems]=useState([]), [selected,setSelected]=useState(null), [preset,setPreset]=useState('Aadhaar / ID card');
 const [orientation,setOrientation]=useState('portrait'), [margin,setMargin]=useState(8), [gap,setGap]=useState(4);
 const [copies,setCopies]=useState(1), [busy,setBusy]=useState(false), [detecting,setDetecting]=useState(false), [notice,setNotice]=useState('Upload an image/PDF or paste an image with Ctrl+V.');
 const [crop,setCrop]=useState({x:0,y:0,w:1,h:1});
 const canvasRef=useRef(null), fileRef=useRef(null);
 const current=items.find(x=>x.id===selected);
 const addImage=(src,name)=>{
   const img=new Image(); img.onload=()=>{const item={id:uid(),src,name,w:img.naturalWidth,h:img.naturalHeight,crop:{x:0,y:0,w:1,h:1},preset}; setItems(v=>[...v,item]);setSelected(item.id);setNotice(name+' added. Choose crop preset and adjust if needed.');}; img.src=src;
 };
 const handleFiles=async list=>{
  for(const f of Array.from(list)){
   if(f.type==='application/pdf' || f.name.toLowerCase().endsWith('.pdf')){
    try{
     const data=await f.arrayBuffer();
     const pdf=await pdfjsLib.getDocument({data, onPassword:(updatePassword)=>{const pw=window.prompt('This PDF is password protected. Enter its password:');if(pw===null)throw new Error('PDF password entry cancelled.');updatePassword(pw);}}).promise;
     for(let p=1;p<=pdf.numPages;p++){
      const page=await pdf.getPage(p), vp=page.getViewport({scale:2});
      const c=document.createElement('canvas'); c.width=vp.width;c.height=vp.height;
      await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      addImage(c.toDataURL('image/png'),`${f.name} — page ${p}`);
     }
     setNotice(`Imported ${pdf.numPages} page(s) from ${f.name}.`);
    }catch(e){setNotice('Could not open PDF. If it is password protected, use the password prompt. '+(e?.message||''));}
   } else if(f.type.startsWith('image/')) addImage(URL.createObjectURL(f),f.name);
  }
 };
 useEffect(()=>{const onPaste=e=>{const f=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'))?.getAsFile();if(f){e.preventDefault();addImage(URL.createObjectURL(f),'Clipboard image');setNotice('Clipboard image added.');}};window.addEventListener('paste',onPaste);return()=>window.removeEventListener('paste',onPaste);},[]);
 useEffect(()=>{if(current){setCrop(current.crop);setPreset(current.preset||'Aadhaar / ID card');}},[selected]);

 const updateCurrent=patch=>setItems(v=>v.map(i=>i.id===selected?{...i,...patch}:i));
 const loadOpenCV=()=>new Promise((resolve,reject)=>{
  if(window.cv?.Mat){resolve(window.cv);return;}
  if(window.__opencvLoading){window.__opencvLoading.then(resolve).catch(reject);return;}
  window.__opencvLoading=new Promise((res,rej)=>{
   const script=document.createElement('script');script.src='https://docs.opencv.org/4.x/opencv.js';script.async=true;
   script.onload=()=>{const started=Date.now();const wait=()=>{if(window.cv?.Mat)res(window.cv);else if(Date.now()-started>30000)rej(new Error('OpenCV load timeout. Page refresh karke dobara try karein.'));else setTimeout(wait,100);};wait();};
   script.onerror=()=>rej(new Error('OpenCV load nahi hui. Internet connection check karein.'));
   document.head.appendChild(script);
  });window.__opencvLoading.then(resolve).catch(reject);
 });
 const autoDetectId=async()=>{
  if(!current)return;setDetecting(true);setNotice('ID card ke corners detect ho rahe hain…');
  let mats=[];
  try{
   const cv=await loadOpenCV(),img=new Image();img.src=current.src;await img.decode();
   const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
   const input=document.createElement('canvas');input.width=Math.round(img.naturalWidth*scale);input.height=Math.round(img.naturalHeight*scale);
   input.getContext('2d').drawImage(img,0,0,input.width,input.height);
   const src=cv.imread(input),gray=new cv.Mat(),blur=new cv.Mat(),edges=new cv.Mat(),contours=new cv.MatVector(),hierarchy=new cv.Mat();
   mats=[src,gray,blur,edges,contours,hierarchy];
   cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(gray,blur,new cv.Size(5,5),0);cv.Canny(blur,edges,50,150);
   cv.findContours(edges,contours,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE);
   let best=null,bestArea=0;
   for(let i=0;i<contours.size();i++){
    const cnt=contours.get(i),peri=cv.arcLength(cnt,true),approx=new cv.Mat();
    cv.approxPolyDP(cnt,approx,.02*peri,true);
    if(approx.rows===4&&cv.isContourConvex(approx)){
     const area=Math.abs(cv.contourArea(approx)),pts=[];
     for(let j=0;j<4;j++)pts.push({x:approx.intPtr(j,0)[0],y:approx.intPtr(j,0)[1]});
     const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys),ratio=Math.max(w,h)/Math.max(1,Math.min(w,h));
     const ratioScore=Math.max(0,1-Math.abs(ratio-1.585)/0.65);const score=area*ratioScore;
     if(score>bestArea&&area>input.width*input.height*.025&&ratio>1.25&&ratio<2.05){bestArea=score;best=pts;}
    }approx.delete();cnt.delete();
   }
   if(!best)throw new Error('ID card ke 4 corners nahi mile. Photo seedhi aur achhi roshni mein lein, ya manual crop karein.');
   const sums=best.map(p=>p.x+p.y),diffs=best.map(p=>p.x-p.y);
   const ordered=[best[sums.indexOf(Math.min(...sums))],best[diffs.indexOf(Math.max(...diffs))],best[sums.indexOf(Math.max(...sums))],best[diffs.indexOf(Math.min(...diffs))]];
   const pts=cv.matFromArray(4,1,cv.CV_32FC2,ordered.flatMap(p=>[p.x,p.y]));
   const dst=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,856,0,856,540,0,540]);
   const transform=cv.getPerspectiveTransform(pts,dst),warped=new cv.Mat();
   cv.warpPerspective(src,warped,transform,new cv.Size(856,540),cv.INTER_LINEAR,cv.BORDER_REPLICATE);
   const out=document.createElement('canvas');cv.imshow(out,warped);
   const newSrc=out.toDataURL('image/jpeg',.94);
   updateCurrent({src:newSrc,w:856,h:540,crop:{x:0,y:0,w:1,h:1},preset:'Aadhaar / ID card'});
   setCrop({x:0,y:0,w:1,h:1});setPreset('Aadhaar / ID card');
   setNotice('Auto corner detection aur perspective correction complete. Print se pehle crop preview zaroor check karein.');
   [pts,dst,transform,warped].forEach(x=>x.delete());
  }catch(e){setNotice(e.message||'Auto detect nahi ho paya. Manual crop use karein.');}
  finally{mats.forEach(x=>{try{x.delete()}catch{}});setDetecting(false);}
 };
 const applyPreset=p=>{setPreset(p);if(current){const r=PRESETS[p].ratio, ir=current.w/current.h;let c={...crop};if(ir>r){const nw=r/ir;c={...c,x:(1-nw)/2,w:nw};}else{const nh=ir/r;c={...c,y:(1-nh)/2,h:nh};}setCrop(c);updateCurrent({crop:c,preset:p});}};
 const setCropValue=(k,v)=>{const c={...crop,[k]:Math.max(0,Math.min(1,Number(v)))}; if(c.x+c.w>1)c.w=1-c.x;if(c.y+c.h>1)c.h=1-c.y;setCrop(c);updateCurrent({crop:c,preset});};
 const remove=id=>{setItems(v=>v.filter(i=>i.id!==id));if(selected===id)setSelected(null);};
 const drawCrop=()=>{if(!current)return;const im=new Image();im.onload=()=>{const c=canvasRef.current;if(!c)return;const ctx=c.getContext('2d');c.width=280;c.height=180;ctx.fillStyle='#eef2f8';ctx.fillRect(0,0,c.width,c.height);const sx=crop.x*im.width,sy=crop.y*im.height,sw=crop.w*im.width,sh=crop.h*im.height;const scale=Math.min(260/sw,160/sh);ctx.drawImage(im,sx,sy,sw,sh,(280-sw*scale)/2,(180-sh*scale)/2,sw*scale,sh*scale);};im.src=current.src;};
 useEffect(drawCrop,[current,crop]);
 const exportPdf=async()=>{
  if(!items.length){setNotice('Add at least one image first.');return;}setBusy(true);
  try{
   const pdf=await PDFDocument.create(), pageW=orientation==='portrait'?595.28:841.89,pageH=orientation==='portrait'?841.89:595.28;
   let page=pdf.addPage([pageW,pageH]);const m=Number(margin)*2.83465,g=Number(gap)*2.83465;
   let x=m,y=pageH-m,rowH=0;
   const expanded=items.flatMap(it=>Array.from({length:Math.max(1,Number(copies)||1)},()=>it));
   for(const it of expanded){
    const presetData=PRESETS[it.preset||preset]||PRESETS['Aadhaar / ID card'];
    const w=presetData.w*2.83465,h=presetData.h*2.83465;
    if(x+w>pageW-m){x=m;y-=rowH+g;rowH=0;}
    if(y-h< m){page=pdf.addPage([pageW,pageH]);x=m;y=pageH-m;rowH=0;}
    const im=new Image();im.src=it.src;await im.decode();
    const c=document.createElement('canvas');c.width=Math.max(1,Math.round(it.crop.w*im.naturalWidth));c.height=Math.max(1,Math.round(it.crop.h*im.naturalHeight));
    c.getContext('2d').drawImage(im,it.crop.x*im.naturalWidth,it.crop.y*im.naturalHeight,c.width,c.height,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));const bytes=await blob.arrayBuffer();const embedded=await pdf.embedPng(bytes);
    page.drawImage(embedded,{x,y:y-h,width:w,height:h});page.drawRectangle({x,y:y-h,width:w,height:h,borderColor:undefined,borderWidth:0});
    x+=w+g;rowH=Math.max(rowH,h);
   }
   const bytes=await pdf.save(),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
   const a=document.createElement('a');a.href=url;a.download='ID-A4-Print.pdf';a.click();URL.revokeObjectURL(url);setNotice('Print-ready A4 PDF downloaded. Print at Actual size / 100%.');
  }catch(e){setNotice('PDF export failed: '+e.message);}finally{setBusy(false);}
 };
 return <div className="app">
  <header><div className="brand"><div className="logo">ID</div><div><h1>ID A4 Print Studio</h1><p>Crop • Arrange • Print</p></div></div><button className="primary" onClick={()=>fileRef.current.click()}>＋ Upload files</button><input ref={fileRef} hidden type="file" multiple accept="image/*,.pdf,application/pdf" onChange={e=>handleFiles(e.target.files)}/></header>
  <main>
   <section className="welcome"><div><h2>ID cards, print-ready.</h2><p>Upload JPG, PNG or PDF, auto-detect card corners, straighten and arrange ID cards on A4.</p></div><button className="paste" onClick={async()=>{try{const a=await navigator.clipboard.read();for(const x of a)for(const t of x.types)if(t.startsWith('image/')){const b=await x.getType(t);addImage(URL.createObjectURL(b),'Clipboard image');return;}setNotice('No image found in clipboard. Copy an image first.');}catch{setNotice('Clipboard permission unavailable. Use Ctrl+V on this page.');}}}>▣ Paste image</button></section>
   <div className="notice">{notice}</div>
   <div className="workspace">
    <section className="panel files"><div className="panelhead"><h3>1. Your files</h3><span>{items.length} item(s)</span></div>
     <div className="drop" onClick={()=>fileRef.current.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();handleFiles(e.dataTransfer.files);}}><div className="uploadicon">↑</div><b>Click to upload or drag files here</b><small>JPG · PNG · WEBP · PDF</small><small>Also paste with Ctrl + V</small></div>
     <div className="thumbs">{items.map(it=><div className={'thumb '+(selected===it.id?'active':'')} key={it.id}><button className="thumbmain" onClick={()=>setSelected(it.id)}><img src={it.src}/><span>{it.name}</span></button><button className="delete" onClick={()=>remove(it.id)}>×</button></div>)}</div>
    </section>
    <section className="panel editor"><div className="panelhead"><h3>2. Crop & size</h3><span>{current?'Selected item':'Select a file'}</span></div>
     {current?<><div className="idtools"><button className="primary" onClick={autoDetectId} disabled={detecting}>{detecting?'Detecting ID…':'✦ AI Auto Detect ID'}</button><span>Aadhaar / PAN / PVC ID · 85.6 × 54 mm</span></div><div className="preview"><canvas ref={canvasRef}/></div><p className="hint">Auto detect card corners and correct perspective. If detection misses, adjust crop controls manually.</p>
      <div className="rangegrid">{[['Left','x'],['Top','y'],['Width','w'],['Height','h']].map(([n,k])=><label key={k}>{n}<input type="range" min="0" max="1" step=".01" value={crop[k]} onChange={e=>setCropValue(k,e.target.value)}/><small>{Math.round(crop[k]*100)}%</small></label>)}</div>
      <div className="sizeinfo">Output size: <b>85.6 × 54 mm (ID card size)</b></div>
     </>:<div className="empty">Choose an uploaded image to crop it.</div>}
    </section>
    <section className="panel settings"><div className="panelhead"><h3>3. A4 page setup</h3></div>
     <label>Page orientation<select value={orientation} onChange={e=>setOrientation(e.target.value)}><option value="portrait">A4 Portrait</option><option value="landscape">A4 Landscape</option></select></label>
     <label>Copies of each item<input type="number" min="1" max="30" value={copies} onChange={e=>setCopies(e.target.value)}/></label>
     <label>Page margin (mm)<input type="number" min="0" max="30" value={margin} onChange={e=>setMargin(e.target.value)}/></label>
     <label>Gap between items (mm)<input type="number" min="0" max="20" value={gap} onChange={e=>setGap(e.target.value)}/></label>
     <div className="paper"><div className={'sheet '+orientation}><span>A4</span><div className="sheetitems">{items.slice(0,6).map(i=><div key={i.id} style={{aspectRatio:(PRESETS[i.preset||preset]?.ratio||1.585),width:orientation==='portrait'?'39%':'27%'}}><img src={i.src}/></div>)}</div></div></div>
     <button className="primary full" disabled={busy||!items.length} onClick={exportPdf}>{busy?'Preparing PDF…':'↓ Download A4 PDF'}</button>
     <button className="secondary full" onClick={()=>window.print()} disabled={!items.length}>Print this screen</button>
     <p className="hint">For exact physical dimensions, download the PDF and print at <b>Actual size / 100%</b>. Turn off “Fit to page”.</p>
    </section>
   </div>
  </main>
  <footer>Private by design · Files stay in your browser · No account required</footer>
 </div>
}
createRoot(document.getElementById('root')).render(<App/>);
