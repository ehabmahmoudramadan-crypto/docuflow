-- Attachment storage for DocuFlow. Private bucket; every object's path starts
-- with its tenant id, and the policies check membership on that first segment.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('df-attachments', 'df-attachments', false, 26214400, null)
on conflict (id) do nothing;

drop policy if exists df_attachments_read on storage.objects;
create policy df_attachments_read on storage.objects for select to authenticated
using (bucket_id = 'df-attachments' and public.df_is_member(((storage.foldername(name))[1])::uuid));

drop policy if exists df_attachments_insert on storage.objects;
create policy df_attachments_insert on storage.objects for insert to authenticated
with check (bucket_id = 'df-attachments' and public.df_can_write(((storage.foldername(name))[1])::uuid));

drop policy if exists df_attachments_update on storage.objects;
create policy df_attachments_update on storage.objects for update to authenticated
using (bucket_id = 'df-attachments' and public.df_can_write(((storage.foldername(name))[1])::uuid));

drop policy if exists df_attachments_delete on storage.objects;
create policy df_attachments_delete on storage.objects for delete to authenticated
using (bucket_id = 'df-attachments' and public.df_can_write(((storage.foldername(name))[1])::uuid));
