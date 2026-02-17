"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Dumbbell, Play, CheckCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { generateTrainingPlan } from "@/lib/training";
import type { TrainingDay } from "@/types";

const DAY_TYPE_COLORS: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400",
  tempo: "bg-orange-500/20 text-orange-400",
  interval: "bg-red-500/20 text-red-400",
  long: "bg-blue-500/20 text-blue-400",
  rest: "bg-gray-500/20 text-gray-400",
};

export default function TrainingPage() {
  const router = useRouter();
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [selectedWeek, setSelectedWeek] = useState(0);
  const [completedDays, setCompletedDays] = useState<Set<string>>(new Set());

  const plan = generateTrainingPlan(level);

  const toggleDay = (weekIdx: number, dayIdx: number) => {
    const key = `${weekIdx}-${dayIdx}`;
    setCompletedDays((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <div className="px-4 pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Training Plan</h1>
        <Dumbbell className="h-5 w-5 text-muted-foreground" />
      </div>

      {/* Level Selection */}
      <Tabs value={level} onValueChange={(v) => setLevel(v as typeof level)}>
        <TabsList className="w-full">
          <TabsTrigger value="beginner" className="flex-1">Beginner</TabsTrigger>
          <TabsTrigger value="intermediate" className="flex-1">Intermediate</TabsTrigger>
          <TabsTrigger value="advanced" className="flex-1">Advanced</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Week Tabs */}
      <div className="flex gap-2">
        {plan.weeks.map((week, idx) => (
          <Button
            key={idx}
            variant={selectedWeek === idx ? "terra" : "secondary"}
            size="sm"
            onClick={() => setSelectedWeek(idx)}
            className="flex-1"
          >
            Week {week.week}
          </Button>
        ))}
      </div>

      {/* Weekly Plan */}
      <div className="space-y-2">
        {plan.weeks[selectedWeek]?.days.map((day: TrainingDay, dayIdx: number) => {
          const isCompleted = completedDays.has(`${selectedWeek}-${dayIdx}`);
          const isRest = day.type === "rest";

          return (
            <motion.div
              key={dayIdx}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: dayIdx * 0.05 }}
            >
              <Card className={isCompleted ? "border-terra-green/30" : ""}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold">{day.day}</span>
                        <Badge
                          className={`text-[10px] ${
                            DAY_TYPE_COLORS[day.type] || ""
                          }`}
                        >
                          {day.type.toUpperCase()}
                        </Badge>
                        {day.distance_km > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {day.distance_km} km
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {day.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      {!isRest && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => router.push("/play")}
                        >
                          <Play className="h-4 w-4 text-terra-green" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => toggleDay(selectedWeek, dayIdx)}
                      >
                        <CheckCircle
                          className={`h-4 w-4 ${
                            isCompleted ? "text-terra-green" : "text-muted-foreground"
                          }`}
                        />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Summary */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <p className="font-mono text-lg text-terra-green">
                {plan.weeks[selectedWeek]?.days
                  .reduce((sum: number, d: TrainingDay) => sum + d.distance_km, 0)
                  .toFixed(1)}
              </p>
              <p className="text-muted-foreground">Total km</p>
            </div>
            <div>
              <p className="font-mono text-lg">
                {plan.weeks[selectedWeek]?.days.filter(
                  (d: TrainingDay) => d.type !== "rest"
                ).length}
              </p>
              <p className="text-muted-foreground">Run days</p>
            </div>
            <div>
              <p className="font-mono text-lg text-terra-blue">
                {plan.weeks[selectedWeek]?.days.filter(
                  (d: TrainingDay) => d.type === "rest"
                ).length}
              </p>
              <p className="text-muted-foreground">Rest days</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
