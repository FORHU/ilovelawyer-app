"use client"

import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog"

interface ConfirmAcceptModalProps {
  direct?: boolean
  open: boolean
  isPending: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Asked before Accept claims a request (in the inbox or on its own page), so a stray click can't take one. */
export function ConfirmAcceptModal({ direct, open, isPending, onConfirm, onClose }: ConfirmAcceptModalProps) {
  const { t } = useTranslation("client-request")
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent role="alertdialog" className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t(direct ? "direct.start" : "confirmAccept.title")}</DialogTitle>
          <DialogDescription>{t(direct ? "direct.reviewInfo" : "confirmAccept.description")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
            {t("confirmAccept.cancel")}
          </Button>
          <Button type="button" variant="accent" isPending={isPending} onClick={onConfirm}>
            {t(direct ? "direct.start" : "confirmAccept.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
