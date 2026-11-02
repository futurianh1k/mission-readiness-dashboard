CREATE TABLE public.maintenance_ai_guard (
  feature text PRIMARY KEY,
  blocked_status integer,
  blocked_message text,
  blocked_type text,
  last_request_at timestamptz
);
GRANT ALL ON public.maintenance_ai_guard TO service_role;
ALTER TABLE public.maintenance_ai_guard ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_maintenance_ai_request()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE guard public.maintenance_ai_guard%ROWTYPE;
BEGIN
  INSERT INTO public.maintenance_ai_guard(feature) VALUES ('summary') ON CONFLICT DO NOTHING;
  SELECT * INTO guard FROM public.maintenance_ai_guard WHERE feature = 'summary' FOR UPDATE;
  IF guard.blocked_status IS NOT NULL THEN
    RETURN jsonb_build_object('status', guard.blocked_status, 'message', guard.blocked_message);
  END IF;
  IF guard.last_request_at > clock_timestamp() - interval '10 seconds' THEN
    RETURN jsonb_build_object('status', 429, 'message', '요약 요청이 진행 중입니다. 잠시 후 다시 요청하세요.');
  END IF;
  UPDATE public.maintenance_ai_guard SET last_request_at = clock_timestamp() WHERE feature = 'summary';
  RETURN jsonb_build_object('status', 200);
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_maintenance_ai_request() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_maintenance_ai_request() TO service_role;