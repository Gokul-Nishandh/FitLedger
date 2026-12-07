Deno.test('fitness coach uses caller auth, cloud consent and an allowlisted aggregate through the provider', async () => {
  const saved = new Map<string,string|undefined>();
  const variables = {
    SUPABASE_URL: 'https://supabase.example.test', SUPABASE_ANON_KEY: 'fixture-publishable',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-service', OPENAI_API_KEY: 'fixture-provider',
  };
  for (const [key,value] of Object.entries(variables)) { saved.set(key,Deno.env.get(key)); Deno.env.set(key,value); }
  const originalServe = Deno.serve, originalFetch = globalThis.fetch;
  let serve: ((request: Request) => Promise<Response>) | undefined;
  let allow = false, count = 0, priorTool = false;
  const day = new Date().toISOString().slice(0,10);
  const assert = (condition:unknown, text:string) => { if (!condition) throw new Error(text); };
  try {
    Deno.serve = ((handler: typeof serve) => {serve = handler;}) as unknown as typeof Deno.serve;
    globalThis.fetch = (async (input: RequestInfo|URL, options?:RequestInit) => {
      const request = new Request(input,options), path = new URL(request.url);
      if (path.pathname === '/auth/v1/user') {
        assert(request.headers.get('authorization') === 'Bearer fixture-jwt','Expected caller token');
        return Response.json({id:'test-account'});
      }
      if (path.pathname.endsWith('fitledger_read_v3')) {
        assert(request.headers.get('authorization') === 'Bearer fixture-jwt','Read must use caller token');
        return Response.json({revision:1,document:{profile:{protein:100},coaching:{aiConsent:allow},nutrition:{entries:[
          {day,grams:100,food:{per100:{protein:25}}},
        ]}}});
      }
      if (path.pathname.endsWith('fitledger_coach_reserve')) {
        assert(request.headers.get('authorization') === 'Bearer fixture-service','Quota must use server credentials');
        const body = await request.json();
        assert(body.owner_id === 'test-account','Quota must use server-determined identity');
        return Response.json(true);
      }
      if (path.hostname !== 'api.openai.com') throw new Error('Unexpected upstream request');
      assert(request.headers.get('authorization') === 'Bearer fixture-provider','Expected provider key');
      const body = await request.json();
      assert(body.store === false,'Provider storage should be disabled');
      assert(body.tools.every((item:{name:string}) => !/sql|userId/i.test(item.name)),'Only fixed aggregate tools permitted');
      if (count++ === 0) {
        assert(body.tool_choice === 'required','First round must use records');
        return Response.json({output:[{type:'function_call',name:'getDailyMacroBalance',call_id:'c1',arguments:'{"days":1,"exercise":null}'}]});
      }
      const tool = body.input.find((item:{type?:string}) => item.type === 'function_call_output');
      priorTool = tool?.call_id === 'c1' && JSON.parse(tool.output).macros.protein.remainingToday === 75;
      return Response.json({output:[{type:'message',content:[{type:'output_text',text:'75 g protein remaining.'}]}]});
    }) as typeof fetch;
    await import('./index.ts');
    if (!serve) throw new Error('No handler registered');
    const invoke = (token?:boolean) => serve!(new Request('http://localhost/',{method:'POST',headers:token ? {authorization:'Bearer fixture-jwt'} : {},
      body:JSON.stringify({question:'How much protein is left today?',day,consent:true})}));
    assert((await invoke()).status === 401,'Anonymous users must be denied');
    assert((await invoke(true)).status === 403,'Cloud consent is mandatory');
    assert(count === 0,'Provider should not be called without consent');
    allow = true;
    const result = await invoke(true);
    assert(result.status === 200 && priorTool && (await result.json()).answer === '75 g protein remaining.','Expected deterministic tool result');
  } finally {
    Deno.serve = originalServe; globalThis.fetch = originalFetch;
    for (const [key,value] of saved) value === undefined ? Deno.env.delete(key) : Deno.env.set(key,value);
  }
});
