import { supabase } from "./supabase";

export async function getActiveWorkspaceId() {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please sign in to access your LIVORA workspace.");
  }

  const { data: membership, error: memberError } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (memberError) {
    throw memberError;
  }

  if (membership?.workspace_id) {
    return { user, workspaceId: membership.workspace_id };
  }

  const { data: createdWorkspace, error: wsError } = await supabase
    .from("workspaces")
    .insert({
      owner_id: user.id,
      name: "Personal Workspace",
      workspace_type: "personal",
    })
    .select("id")
    .single();

  if (wsError) {
    throw wsError;
  }

  await supabase.from("workspace_members").insert({
    workspace_id: createdWorkspace.id,
    user_id: user.id,
    role: "owner",
  });

  return { user, workspaceId: createdWorkspace.id };
}
