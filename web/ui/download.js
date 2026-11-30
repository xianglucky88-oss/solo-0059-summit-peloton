export function download(report) {
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{ type:'application/json' }));
  link.href=url; link.download='summit-peloton-two-team-results.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}
