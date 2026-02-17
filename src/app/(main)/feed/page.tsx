"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { MapPin, Zap, Shield, ArrowUp, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistance } from "@/lib/utils";
import type { Activity } from "@/types";

const ACTIVITY_ICONS: Record<string, React.ReactNode> = {
  run_completed: <MapPin className="h-4 w-4 text-terra-green" />,
  cell_captured: <Shield className="h-4 w-4 text-terra-blue" />,
  cell_stolen: <Zap className="h-4 w-4 text-terra-orange" />,
  level_up: <ArrowUp className="h-4 w-4 text-terra-purple" />,
  club_joined: <Users className="h-4 w-4 text-terra-blue" />,
};

function ActivityDescription({ activity }: { activity: Activity }) {
  const payload = activity.payload as Record<string, number | string>;
  switch (activity.type) {
    case "run_completed":
      return (
        <span>
          completed a <strong>{formatDistance(payload.distance_km as number)} km</strong> run
          {payload.cells_captured ? ` and captured ${payload.cells_captured} cells` : ""}
        </span>
      );
    case "cell_stolen":
      return <span>stole a territory cell!</span>;
    case "level_up":
      return (
        <span>
          reached <strong>Level {payload.new_level}</strong>!
        </span>
      );
    case "club_joined":
      return <span>joined a crew</span>;
    default:
      return <span>{activity.type}</span>;
  }
}

export default function FeedPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    const fetchFeed = async () => {
      const { data } = await supabase
        .from("activity")
        .select("*, profiles(name, avatar_url)")
        .order("created_at", { ascending: false })
        .limit(50);

      if (data) {
        setActivities(data as unknown as Activity[]);
      }
      setLoading(false);
    };

    fetchFeed();
  }, [supabase]);

  return (
    <div className="px-4 pt-4">
      <h1 className="text-xl font-bold mb-4">Activity Feed</h1>

      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : activities.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>No activity yet. Go for a run!</p>
        </div>
      ) : (
        <div className="space-y-3 pb-4">
          {activities.map((activity, index) => {
            const profile = activity.profiles;
            return (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card>
                  <CardContent className="p-4 flex items-start gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={profile?.avatar_url || ""} />
                      <AvatarFallback className="text-xs">
                        {(profile?.name || "?").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {ACTIVITY_ICONS[activity.type]}
                        <span className="text-sm font-medium truncate">
                          {profile?.name || "Runner"}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        <ActivityDescription activity={activity} />
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(activity.created_at).toLocaleString()}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
