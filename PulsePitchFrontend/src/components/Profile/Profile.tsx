import { useState, useEffect } from "react"
import { useParams } from "react-router-dom"
import { useUserProfile } from "../../hooks/useUserProfile"
import { useEditUserProfile } from "../../hooks/useUserProfile"
import { Card } from "../ui/Card"
import { Button } from "../ui/Button"
import { Modal, ModalBody, ModalFooter } from "../ui/Modal"
import { Input } from "../ui/Input"
import { Avatar, ConfirmDialog } from "../ui"
import { Mail, Pencil } from "lucide-react"
import { UserProfileDTO } from "../../types"

interface ProfileProps {
  loggedInUser: UserProfileDTO | null;
}

interface ProfileFormData {
  firstName: string;
  lastName: string;
  email: string;
}

export const Profile = ({ loggedInUser }: ProfileProps) => {
  const { id } = useParams<{ id: string }>()
  const { data: userProfile } = useUserProfile(id ? parseInt(id) : undefined)
  const updateUserProfileMutation = useEditUserProfile()
  const { mutate: updateUserProfile } = updateUserProfileMutation
  const [showModal, setShowModal] = useState<boolean>(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false)
  const [formData, setFormData] = useState<ProfileFormData>({ firstName: '', lastName: '', email: ''})
  const [errors, setErrors] = useState<Partial<ProfileFormData>>({})

  useEffect(() => {
    if (userProfile) {
      setFormData({
        firstName: userProfile.firstName || '',
        lastName: userProfile.lastName || '',
        email: userProfile.email || ''
      })
    }
  }, [userProfile])

  if (!userProfile) return null

  const validateProfile = (): Partial<ProfileFormData> => {
    const newErrors: Partial<ProfileFormData> = {}
    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required'
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Last name is required'
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address'
    }
    return newErrors
  }

  const handleSave = () => {
    const validationErrors = validateProfile()
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors({})
    updateUserProfile( { id: userProfile.id, data: formData },
      { onSuccess: () => { setShowModal(false)}})}

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="mb-4 overflow-hidden">
        <div className="pitch-stripes h-24" />
        <div className="px-6 pb-6">
          <Avatar
            firstName={userProfile.firstName}
            lastName={userProfile.lastName}
            size="lg"
            className="-mt-8 mb-3 ring-4 ring-surface"
          />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-neutral-900">{userProfile.firstName} {userProfile.lastName}</h1>
              <p className="flex items-center gap-1.5 truncate text-neutral-500">
                <Mail className="h-4 w-4 flex-shrink-0" />
                {userProfile.email}
              </p>
            </div>
            {loggedInUser?.id === userProfile.id && (
              <Button variant="outline" size="sm" onClick={() => setShowModal(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit profile
              </Button>
            )}
          </div>
        </div>
      </Card>
      {loggedInUser?.id === userProfile.id && (
        <Card className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-neutral-900">Delete account</h2>
            <p className="text-sm text-neutral-500">Permanently remove your account and data.</p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setShowDeleteConfirm(true)}>
            Delete account
          </Button>
        </Card>
      )}
      {showModal && (
        <Modal isOpen={true} onClose={() => setShowModal(false)} title="Edit Profile" size="md">
          <ModalBody>
            <Input
              label="First Name"
              value={formData.firstName}
              placeholder="First Name"
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              error={errors.firstName}
              className="mb-4"
            />
            <Input
              label="Last Name"
              value={formData.lastName}
              placeholder="Last Name"
              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              error={errors.lastName}
              className="mb-4"
            />
            <Input
              label="Email"
              type="email"
              value={formData.email}
              placeholder="Email"
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              error={errors.email}
            />
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" onClick={() => setShowModal(false)} disabled={updateUserProfileMutation.isPending}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave} loading={updateUserProfileMutation.isPending}>
              Save
            </Button>
          </ModalFooter>
        </Modal>
      )}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          console.log("Delete account confirmed")
          setShowDeleteConfirm(false)
        }}
        title="Delete Account"
        message="Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently removed."
        confirmText="Delete Account"
      />
    </div>
  )
}