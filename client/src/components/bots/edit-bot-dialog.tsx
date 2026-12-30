import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Bot } from "@shared/schema";
import { insertBotSchema } from "@shared/schema";
import { z } from "zod";
import { Link, AlertCircle } from "lucide-react";
import { useSocialAccountsByPlatform, type SocialAccount } from "@/hooks/useSocialAccounts";

const editBotSchema = insertBotSchema.omit({ userId: true }).extend({
  name: z.string().min(1, "Bot name is required"),
  platform: z.enum(["tiktok", "instagram", "facebook", "twitter", "youtube"]),
});

type EditBotForm = z.infer<typeof editBotSchema>;

interface EditBotDialogProps {
  bot: Bot;
  children: React.ReactNode;
}

export default function EditBotDialog({ bot, children }: EditBotDialogProps) {
  const [open, setOpen] = useState(false);
  const [socialAccountId, setSocialAccountId] = useState<string>(
    bot.socialAccountId?.toString() || ""
  );
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<EditBotForm>({
    resolver: zodResolver(editBotSchema),
    defaultValues: {
      name: bot.name,
      description: bot.description || "",
      platform: bot.platform as any,
    },
  });

  // Watch platform changes to load relevant accounts
  const selectedPlatform = form.watch("platform");

  // Fetch social accounts for the selected platform
  const { data: platformAccounts = [], isLoading: accountsLoading } = useSocialAccountsByPlatform(
    selectedPlatform || undefined
  );

  // Reset social account when platform changes (unless it matches original)
  useEffect(() => {
    if (selectedPlatform !== bot.platform) {
      setSocialAccountId("");
    } else {
      setSocialAccountId(bot.socialAccountId?.toString() || "");
    }
  }, [selectedPlatform, bot.platform, bot.socialAccountId]);

  const hasAccountsForPlatform = platformAccounts.length > 0;

  const editBotMutation = useMutation({
    mutationFn: async (data: EditBotForm & { socialAccountId?: number }) => {
      return apiRequest("PUT", `/api/bots/${bot.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
      queryClient.invalidateQueries({ queryKey: ["/api/social-accounts"] });
      toast({
        title: "Bot Updated",
        description: "Your bot has been successfully updated.",
      });
      setOpen(false);
      form.reset();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update bot. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditBotForm) => {
    editBotMutation.mutate({
      ...data,
      socialAccountId: socialAccountId ? parseInt(socialAccountId) : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-md bg-card-bg border-secondary-brown">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-accent-gold">
            Edit Bot
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[#f3eee6]">Bot Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="Enter bot name"
                      className="bg-dark-brown border-secondary-brown text-[#f3eee6] placeholder:text-neutral-gray focus:border-accent-gold"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[#f3eee6]">Description</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Describe what your bot does..."
                      className="bg-dark-brown border-secondary-brown text-[#f3eee6] placeholder:text-neutral-gray focus:border-accent-gold min-h-[100px]"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="platform"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-[#f3eee6]">Platform</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="bg-dark-brown border-secondary-brown text-[#f3eee6] focus:border-accent-gold">
                        <SelectValue placeholder="Select a platform" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="bg-dark-brown border-secondary-brown">
                      <SelectItem value="tiktok" className="text-[#f3eee6] hover:bg-secondary-brown">
                        TikTok (not yet available)
                      </SelectItem>
                      <SelectItem value="instagram" className="text-[#f3eee6] hover:bg-secondary-brown">
                        Instagram (not yet available)
                      </SelectItem>
                      <SelectItem value="facebook" className="text-[#f3eee6] hover:bg-secondary-brown">
                        Facebook
                      </SelectItem>
                      <SelectItem value="twitter" className="text-[#f3eee6] hover:bg-secondary-brown">
                        Twitter (not yet available)
                      </SelectItem>
                      <SelectItem value="youtube" className="text-[#f3eee6] hover:bg-secondary-brown">
                        YouTube (not yet available)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Social Account Selector */}
            {selectedPlatform && (
              <div className="space-y-2">
                <Label className="text-[#f3eee6] flex items-center">
                  <Link className="w-4 h-4 mr-2 text-accent-gold" />
                  Linked Social Account
                </Label>

                {accountsLoading ? (
                  <div className="h-10 bg-secondary-brown rounded animate-pulse" />
                ) : hasAccountsForPlatform ? (
                  <Select value={socialAccountId} onValueChange={setSocialAccountId}>
                    <SelectTrigger className="bg-dark-brown border-secondary-brown text-[#f3eee6] focus:border-accent-gold">
                      <SelectValue placeholder="Select account (optional)" />
                    </SelectTrigger>
                    <SelectContent className="bg-dark-brown border-secondary-brown">
                      <SelectItem value="" className="text-[#f3eee6] hover:bg-secondary-brown">
                        No account linked
                      </SelectItem>
                      {platformAccounts.map((account: SocialAccount) => (
                        <SelectItem
                          key={account.id}
                          value={account.id.toString()}
                          className="text-[#f3eee6] hover:bg-secondary-brown"
                        >
                          <div className="flex items-center">
                            <span>{account.accountName}</span>
                            {account.accountHandle && (
                              <span className="text-neutral-gray ml-2 text-sm">
                                {account.accountHandle}
                              </span>
                            )}
                            {account.status === "active" && (
                              <Badge className="ml-2 bg-green-500 text-xs">Active</Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="bg-secondary-brown rounded-lg p-3 border border-dashed border-accent-gold">
                    <div className="flex items-center text-yellow-400">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      <span className="text-sm">No {selectedPlatform} accounts connected</span>
                    </div>
                    <p className="text-xs text-neutral-gray mt-1">
                      {selectedPlatform === "facebook"
                        ? "Go to Connected Accounts to connect your Facebook Page."
                        : "This platform is not yet available — only Facebook Pages can be connected."}
                    </p>
                  </div>
                )}
                <p className="text-xs text-neutral-gray">
                  Link an account to use its credentials for posting
                </p>
              </div>
            )}

            <div className="flex space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="flex-1 border-secondary-brown text-neutral-gray hover:bg-secondary-brown hover:text-[#f3eee6]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={editBotMutation.isPending}
                className="flex-1 bg-accent-gold text-primary-black hover:opacity-90 font-semibold"
              >
                {editBotMutation.isPending ? "Updating..." : "Update Bot"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}