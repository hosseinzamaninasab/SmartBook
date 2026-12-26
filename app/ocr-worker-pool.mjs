// Keep at most one idle worker; jobs own their lease, and cancellation or a
// failed scan must discard the worker rather than reusing uncertain state.
export function createWarmWorkerPool({idleMs=45000,maxUses=12}={}) {
  let idle=null, timer=null, created=0, reused=0, generation=0;
  function clearIdle(){
    if(timer!==null)clearTimeout(timer);
    timer=null;
    const lease=idle;idle=null;
    return lease;
  }
  function destroy(lease){
    if(!lease || lease.closed)return;
    lease.closed=true;lease.report=null;
    void Promise.resolve(lease.worker?.terminate()).catch(()=>{});
  }
  async function acquire(language, create, report){
    const previous=clearIdle();
    if(previous?.language===language&&!previous.closed){
      previous.report=report;previous.uses++;reused++;return previous;
    }
    destroy(previous);
    const lease={language,report,uses:1,closed:false,generation};
    lease.worker=await create(event=>lease.report?.(event));
    created++;
    return lease;
  }
  function release(lease, reusable=true){
    if(!lease||lease.closed)return;
    lease.report=null;
    if(!reusable || lease.generation!==generation || lease.uses>=maxUses){destroy(lease);return;}
    destroy(clearIdle());idle=lease;
    timer=setTimeout(()=>destroy(clearIdle()),idleMs);
  }
  function close(){generation++;destroy(clearIdle());}
  return {acquire,release,close,stats:()=>({created,reused,idle:Boolean(idle)})};
}
