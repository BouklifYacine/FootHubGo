"use client"

import * as React from "react"
import { format } from "date-fns"
import { fr } from "date-fns/locale"
import { Calendar as CalendarIcon, Clock } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

/** Props forwarded to the trigger button (the field label points at its id, errors are described). */
type TriggerProps = Pick<
  React.ComponentProps<"button">,
  "id" | "aria-invalid" | "aria-describedby" | "onBlur"
>

interface DateTimePickerProps extends TriggerProps {
  value?: Date
  onChange?: (date: Date) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

const DEFAULT_TIME = "10:00"

/** Date + time. Any date can be picked (past ones too, like the phones' native input): the form schema validates. */
export function DateTimePicker({
  value,
  onChange,
  placeholder = "Choisir une date et une heure",
  disabled = false,
  className,
  ...triggerProps
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false)
  // The time typed before a day is chosen (the value only exists once a day is picked).
  const [pendingTime, setPendingTime] = React.useState(DEFAULT_TIME)
  const timeValue = value ? format(value, "HH:mm") : pendingTime

  const withTime = (day: Date, time: string) => {
    const [hours, minutes] = time.split(":")
    const next = new Date(day)
    next.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0)
    return next
  }

  const handleDateSelect = (date: Date | undefined) => {
    if (date) onChange?.(withTime(date, timeValue))
  }

  const handleTimeChange = (time: string) => {
    if (!time) return
    if (value) onChange?.(withTime(value, time))
    else setPendingTime(time)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          {...triggerProps}
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal aria-invalid:border-destructive",
            !value && "text-muted-foreground",
            className
          )}
          disabled={disabled}
        >
          <CalendarIcon className="mr-2 h-4 w-4" aria-hidden />
          {value ? (
            <span>
              {format(value, "PPP", { locale: fr })} à {timeValue}
            </span>
          ) : (
            <span>{placeholder}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="space-y-3 p-3">
          <Calendar
            mode="single"
            selected={value}
            defaultMonth={value}
            onSelect={handleDateSelect}
            captionLayout="dropdown"
          />
          <div className="flex items-center space-x-2 px-3 pb-3">
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
            <Input
              type="time"
              value={timeValue}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="w-auto"
              aria-label="Heure"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

interface DatePickerProps extends TriggerProps {
  date?: Date
  onSelect?: (date: Date | undefined) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

/** Date only. Any date can be picked: the form schema validates. */
export function DatePicker({
  date,
  onSelect,
  placeholder = "Choisir une date",
  disabled = false,
  className,
  ...triggerProps
}: DatePickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          {...triggerProps}
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal aria-invalid:border-destructive",
            !date && "text-muted-foreground",
            className
          )}
          disabled={disabled}
        >
          <CalendarIcon className="mr-2 h-4 w-4" aria-hidden />
          {date ? format(date, "PPP", { locale: fr }) : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={onSelect}
          autoFocus
          captionLayout="dropdown"
        />
      </PopoverContent>
    </Popover>
  )
}
