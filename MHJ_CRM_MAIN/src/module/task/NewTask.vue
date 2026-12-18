<template>
  <div
    :id="modalId"
    class="modal fade"
    data-bs-backdrop="static"
    tabindex="-1"
    :aria-labelledby="`${modalId}-title`"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-xl modal-dialog-scrollable task-form-dialog">
      <div class="modal-content task-form-modal">
        <div class="modal-header border-0 pb-0">
          <div>
            <span class="badge badge-light-primary mb-2">{{
              formMeta.badge
            }}</span>
            <h4 :id="`${modalId}-title`" class="modal-title">
              {{ formMeta.title }}
            </h4>
            <p class="mb-0 text-muted">
              {{ formMeta.description }}
            </p>
          </div>
          <button
            class="btn-close"
            type="button"
            data-bs-dismiss="modal"
            aria-label="Tutup"
          ></button>
        </div>

        <form
          class="needs-validation mhj-form"
          novalidate
          @submit.prevent="submitTask"
        >
          <div class="modal-body pt-4">
            <section class="form-section">
              <div class="section-heading">
                <span class="section-icon"
                  ><vue-feather type="clipboard"></vue-feather
                ></span>
                <div>
                  <h5>Informasi Tugas</h5>
                  <p>Kategori, penanggung jawab, dan jadwal aktivitas.</p>
                </div>
              </div>

              <div class="row g-3">
                <div class="col-12">
                  <label class="form-label" :for="`${modalId}-task-name`"
                    >Nama Tugas</label
                  >
                  <div class="input-group task-name-input">
                    <input
                      :id="`${modalId}-task-name`"
                      v-model="taskName"
                      class="form-control"
                      :class="{ 'auto-filled-input': !isTaskNameEditable }"
                      type="text"
                      placeholder="Otomatis: Kategori_Produk_Perusahaan"
                      :disabled="!isTaskNameEditable"
                    />
                    <button
                      class="btn task-name-edit"
                      type="button"
                      :title="
                        isTaskNameEditable
                          ? 'Selesai mengedit nama tugas'
                          : 'Edit nama tugas'
                      "
                      :aria-label="
                        isTaskNameEditable
                          ? 'Selesai mengedit nama tugas'
                          : 'Edit nama tugas'
                      "
                      :aria-pressed="isTaskNameEditable"
                      @click="toggleTaskNameEditing"
                    >
                      <vue-feather
                        :type="isTaskNameEditable ? 'check' : 'edit-2'"
                        size="15"
                      ></vue-feather>
                    </button>
                  </div>
                  <small class="text-muted">
                    Nama terbentuk otomatis dari kategori, produk, dan
                    perusahaan.
                  </small>
                </div>

                <div class="col-md-6">
                  <label class="form-label"
                    >Kategori <span class="txt-danger">*</span></label
                  >
                  <Select
                    v-model="form.category"
                    :options="categoryOptions"
                    placeholder="Pilih kategori aktivitas"
                    display-key="label"
                    get-value-key="value"
                    :form-submitted="formSubmitted"
                  />
                  <input
                    v-if="isCustomCategory"
                    v-model.trim="form.customCategory"
                    class="form-control mt-2"
                    :class="{
                      'is-invalid': formSubmitted && !form.customCategory,
                    }"
                    type="text"
                    placeholder="Ketik kategori lainnya"
                  />
                </div>

                <div class="col-md-6">
                  <label class="form-label" :for="`${modalId}-task-owner`"
                    >Owner {{ formMeta.shortLabel }}
                    <span class="txt-danger">*</span></label
                  >
                  <input
                    :id="`${modalId}-task-owner`"
                    v-model="form.owner"
                    class="form-control auto-filled-input"
                    :class="{ 'is-invalid': formSubmitted && !form.owner }"
                    type="text"
                    readonly
                  />
                  <small class="text-muted"
                    >Mengikuti user yang sedang login.</small
                  >
                </div>
              </div>
            </section>

            <section class="form-section">
              <div class="section-heading">
                <span class="section-icon"
                  ><vue-feather type="briefcase"></vue-feather
                ></span>
                <div>
                  <h5>Konteks Peluang</h5>
                  <p>
                    Hubungkan tugas ke peluang untuk mengisi data otomatis dan
                    memperbarui pipeline.
                  </p>
                </div>
              </div>

              <div class="row g-3">
                <div class="col-12">
                  <label class="form-label d-block"
                    >{{ opportunityLabel }}
                    <span class="txt-danger">*</span></label
                  >
                  <div class="d-flex flex-wrap gap-3">
                    <label
                      class="project-choice"
                      :class="{ active: !form.hasProject }"
                    >
                      <input
                        v-model="form.hasProject"
                        type="radio"
                        :value="false"
                      />
                      <span>{{
                        taskType === "sales" ? "Tidak ada" : "Tidak"
                      }}</span>
                    </label>
                    <label
                      class="project-choice"
                      :class="{ active: form.hasProject }"
                    >
                      <input
                        v-model="form.hasProject"
                        type="radio"
                        :value="true"
                      />
                      <span>{{ taskType === "sales" ? "Ada" : "Ya" }}</span>
                    </label>
                  </div>
                </div>

                <div v-if="form.hasProject" class="col-12">
                  <label class="form-label"
                    >{{
                      taskType === "app-specialist"
                        ? "Cari Serial Number"
                        : "Pilih Peluang Real CRM"
                    }}
                    <span class="txt-danger">*</span></label
                  >
                  <Select
                    v-model="form.project"
                    :options="
                      taskType === 'app-specialist'
                        ? serialProjectOptions
                        : projectOptions
                    "
                    :placeholder="
                      taskType === 'app-specialist'
                        ? 'Cari dan pilih serial number...'
                        : 'Pilih peluang dari database...'
                    "
                    :display-key="
                      taskType === 'app-specialist' ? 'serialNumber' : 'label'
                    "
                    get-value-key="value"
                    :form-submitted="formSubmitted"
                    :remote-search="taskType !== 'app-specialist'"
                    :searching="taskStore.lookupSearching.peluang"
                    @search="onPeluangSearch"
                  />
                  <button
                    v-if="canAddProject && taskType !== 'app-specialist'"
                    class="btn btn-link btn-sm mt-1 mhj-form-add-button"
                    type="button"
                    @click="openProjectModal"
                  >
                    <MhjIcon name="action_add" :size="14" />Tambah Peluang Baru
                  </button>
                  <small
                    v-if="taskType === 'app-specialist'"
                    class="text-muted"
                  >
                    Memilih serial number akan menampilkan konfirmasi ringkasan
                    peluang Sales.
                  </small>
                </div>

                <template v-if="showContextFields">
                  <div class="col-12">
                    <label class="form-label"
                      >Faskes <span class="txt-danger">*</span></label
                    >
                    <Select
                      v-model="form.hospital"
                      :options="hospitalOptions"
                      placeholder="Cari dan pilih faskes"
                      display-key="label"
                      subtitle-key="address"
                      get-value-key="value"
                      :form-submitted="formSubmitted"
                      :disabled="hospitalLocked"
                      :disable-clear-button="hospitalLocked"
                      :remote-search="true"
                      :searching="taskStore.lookupSearching.faskes"
                      @search="onFaskesSearch"
                    />
                    <small v-if="hospitalLocked" class="text-muted"
                      >Faskes mengikuti peluang yang dipilih.</small
                    >
                  </div>

                  <div class="col-12">
                    <label class="form-label"
                      >Kontak Person <span class="txt-danger">*</span></label
                    >
                    <Select
                      v-model="form.contact"
                      :options="availableContacts"
                      placeholder="Pilih satu atau lebih kontak / dokter / PIC"
                      display-key="label"
                      get-value-key="value"
                      :multi-select="true"
                      :form-submitted="formSubmitted"
                      :removable-tags="true"
                    />
                    <button
                      v-if="canAddContact"
                      class="btn btn-link btn-sm mt-1 mhj-form-add-button"
                      type="button"
                      :disabled="!form.hospital.selected"
                      @click="openContactModal"
                    >
                      <MhjIcon name="action_add" :size="14" />Tambah Kontak Baru
                    </button>
                  </div>

                  <div class="col-12">
                    <label class="form-label">
                      Tanggal dan Waktu Kunjungan
                      <span class="txt-danger">*</span>
                    </label>
                    <div class="row g-2">
                      <div class="col-sm-7">
                        <label
                          class="form-label small text-muted mb-1"
                          :for="`${modalId}-task-date`"
                          >Tanggal</label
                        >
                        <input
                          :id="`${modalId}-task-date`"
                          v-model="scheduleDate"
                          class="form-control"
                          :class="{
                            'is-invalid':
                              formSubmitted && Boolean(scheduleValidationMessage),
                          }"
                          type="date"
                          :min="minimumScheduleDate"
                          @focus="refreshMinimumSchedule"
                        />
                      </div>
                      <div class="col-sm-5">
                        <label class="form-label small text-muted mb-1">Waktu</label>
                        <div class="d-flex align-items-center gap-1">
                          <input
                            :id="`${modalId}-task-hour`"
                            :value="scheduleHour"
                            class="form-control text-center"
                            :class="{
                              'is-invalid':
                                formSubmitted && Boolean(scheduleValidationMessage),
                            }"
                            type="text"
                            inputmode="numeric"
                            maxlength="2"
                            placeholder="HH"
                            aria-label="Jam (0-23)"
                            @input="onHourInput"
                          />
                          <span class="fw-bold">:</span>
                          <input
                            :id="`${modalId}-task-minute`"
                            :value="scheduleMinute"
                            class="form-control text-center"
                            :class="{
                              'is-invalid':
                                formSubmitted && Boolean(scheduleValidationMessage),
                            }"
                            type="text"
                            inputmode="numeric"
                            maxlength="2"
                            placeholder="MM"
                            aria-label="Menit (0-59)"
                            @input="onMinuteInput"
                          />
                        </div>
                      </div>
                    </div>
                    <div
                      v-if="formSubmitted && scheduleValidationMessage"
                      class="invalid-feedback d-block"
                    >
                      {{ scheduleValidationMessage }}
                    </div>
                  </div>

                  <div class="col-md-6">
                    <label class="form-label"
                      >Divisi <span v-if="!noDivision" class="txt-danger">*</span></label
                    >
                    <!-- Disamakan dengan form tambah peluang: satu divisi saja. -->
                    <Select
                      v-if="!noDivision"
                      v-model="form.divisions"
                      :options="taskStore.lookups.divisi"
                      placeholder="Pilih Divisi Produk"
                      display-key="label"
                      get-value-key="value"
                      :form-submitted="formSubmitted"
                      :disabled="form.hasProject"
                      :disable-clear-button="form.hasProject"
                    />
                    <div v-if="!form.hasProject" class="form-check" :class="{ 'mt-2': !noDivision }">
                      <input :id="`${modalId}-no-division`" v-model="noDivision" class="form-check-input" type="checkbox" />
                      <label class="form-check-label" :for="`${modalId}-no-division`">Tidak Ada</label>
                    </div>
                    <small v-if="form.hasProject" class="text-muted"
                      >Divisi mengikuti peluang dan tidak dapat diubah dari
                      tugas.</small
                    >
                  </div>

                  <div class="col-md-6">
                    <label class="form-label"
                      >Product
                      <span v-if="!form.unrelatedProduct && !noDivision" class="txt-danger"
                        >*</span
                      ></label
                    >
                    <Select
                      v-if="!form.unrelatedProduct && !noDivision"
                      v-model="form.products"
                      :options="availableProducts"
                      :placeholder="
                        availableProducts.length
                          ? 'Pilih satu atau lebih product'
                          : 'Tidak ada product untuk divisi ini'
                      "
                      display-key="label"
                      get-value-key="value"
                      :multi-select="true"
                      :disabled="
                        isEditing ||
                        form.hasProject ||
                        !selectedDivisions.length
                      "
                      :required="true"
                      :form-submitted="formSubmitted"
                      :removable-tags="true"
                      :remote-search="true"
                      :searching="taskStore.lookupSearching.produk"
                      @search="onProdukSearch"
                    />
                    <div
                      v-if="!form.hasProject && !noDivision"
                      class="form-check"
                      :class="{ 'mt-2': !form.unrelatedProduct }"
                    >
                      <input
                        :id="`${modalId}-unrelated-product`"
                        v-model="form.unrelatedProduct"
                        class="form-check-input"
                        type="checkbox"
                      />
                      <label
                        class="form-check-label"
                        :for="`${modalId}-unrelated-product`"
                        >Tidak Terkait Produk Tertentu</label
                      >
                    </div>
                  </div>

                  <div
                    v-if="form.hasProject && taskType === 'sales'"
                    class="col-12"
                  >
                    <div class="pipeline-box">
                      <div class="current-stage">
                        <span>Stage saat ini</span>
                        <strong>{{ currentStageLabel || "-" }}</strong>
                      </div>
                      <vue-feather
                        type="arrow-right"
                        class="pipeline-arrow"
                      ></vue-feather>
                      <div class="new-stage">
                        <label class="form-label"
                          >Stage Peluang
                          <span class="txt-danger">*</span></label
                        >
                        <Select
                          v-model="form.pipeline"
                          :options="stageOptions"
                          placeholder="Pilih stage baru"
                          display-key="label"
                          get-value-key="value"
                          :form-submitted="formSubmitted"
                        />
                      </div>
                    </div>
                    <small class="text-muted">
                      Menyimpan tugas akan memperbarui stage pada Daftar
                      Peluang.
                    </small>
                  </div>

                  <div
                    v-if="taskType === 'app-specialist' && !form.hasProject"
                    class="col-12"
                  >
                    <label
                      class="form-label"
                      :for="`${modalId}-task-serial-number`"
                    >
                      Serial Number <span class="txt-danger">*</span>
                    </label>
                    <input
                      :id="`${modalId}-task-serial-number`"
                      v-model.trim="form.serialNumber"
                      class="form-control"
                      :class="{
                        'is-invalid': formSubmitted && !form.serialNumber,
                      }"
                      type="text"
                      placeholder="Masukkan serial number produk"
                    />
                    <small class="text-muted">
                      Isi serial number perangkat yang ditangani.
                    </small>
                  </div>
                </template>
              </div>
            </section>

            <section class="form-section">
              <div class="section-heading">
                <span class="section-icon"
                  ><vue-feather type="file-text"></vue-feather
                ></span>
                <div>
                  <h5>Catatan dan Bukti Kunjungan</h5>
                  <p>
                    Tambahkan detail aktivitas, foto langsung, dan posisi saat
                    ini.
                  </p>
                </div>
              </div>

              <div class="row g-3">
                <div class="col-12">
                  <label class="form-label" :for="`${modalId}-task-notes`"
                    >Notes / Agenda</label
                  >
                  <textarea
                    :id="`${modalId}-task-notes`"
                    v-model.trim="form.notes"
                    class="form-control"
                    rows="4"
                    placeholder="Tambahkan agenda pertemuan atau detail tugas (opsional)..."
                  ></textarea>
                </div>

                <div class="col-lg-6">
                  <label class="form-label">Live Photo (Watermark GPS)</label>
                  <div class="evidence-box">
                    <template v-if="cameraOpen">
                      <video
                        ref="videoRef"
                        class="camera-preview"
                        autoplay
                        muted
                        playsinline
                      ></video>
                      <div class="evidence-actions evidence-actions--split">
                        <button
                          class="btn btn-primary evidence-main-button"
                          type="button"
                          :disabled="capturingPhoto"
                          @click="capturePhoto"
                        >
                          <span
                            v-if="capturingPhoto"
                            class="spinner-border spinner-border-sm me-2"
                          ></span>
                          <SolarIcon
                            v-else
                            name="camera"
                            :size="18"
                            class="me-2"
                            color="currentColor"
                            secondary-color="currentColor"
                            :secondary-opacity="1"
                            aria-hidden="true"
                          />
                          {{
                            capturingPhoto
                              ? "Memproses watermark..."
                              : "Ambil Foto"
                          }}
                        </button>
                        <button
                          class="btn btn-outline-secondary evidence-main-button"
                          type="button"
                          @click="stopCamera"
                        >
                          Tutup Kamera
                        </button>
                      </div>
                    </template>
                    <template v-else-if="photoPreview">
                      <button
                        class="photo-preview-trigger"
                        type="button"
                        aria-label="Buka preview foto ukuran penuh"
                        @click="openFullPhotoPreview"
                      >
                        <img
                          :src="photoPreview"
                          class="photo-preview"
                          alt="Preview foto kunjungan dengan watermark GPS"
                        />
                        <span class="photo-preview-zoom">
                          <vue-feather
                            type="maximize-2"
                            size="17"
                          ></vue-feather>
                          Lihat penuh
                        </span>
                      </button>
                      <div class="evidence-actions evidence-actions--primary">
                        <button
                          class="btn btn-outline-primary evidence-main-button"
                          type="button"
                          @click="openCamera"
                        >
                          <vue-feather
                            type="refresh-cw"
                            class="me-2"
                          ></vue-feather>
                          Foto Ulang
                        </button>
                        <button
                          class="btn btn-outline-danger icon-button"
                          type="button"
                          aria-label="Hapus foto"
                          @click="removePhoto"
                        >
                          <vue-feather type="x" size="17"></vue-feather>
                        </button>
                      </div>
                    </template>
                    <template v-else>
                      <button
                        class="btn btn-outline-primary evidence-main-button w-100"
                        type="button"
                        :disabled="cameraStarting"
                        @click="openCamera"
                      >
                        <span
                          v-if="cameraStarting"
                          class="spinner-border spinner-border-sm me-2"
                        ></span>
                        <SolarIcon
                          v-else
                          name="camera"
                          :size="18"
                          class="me-2"
                          color="currentColor"
                          secondary-color="currentColor"
                          :secondary-opacity="1"
                          aria-hidden="true"
                        />
                        {{
                          cameraStarting ? "Membuka kamera..." : "Buka Kamera"
                        }}
                      </button>
                      <p class="mb-0 text-muted">
                        Foto hanya dapat diambil langsung melalui kamera
                        perangkat.
                      </p>
                    </template>
                    <small v-if="cameraError" class="text-danger">{{
                      cameraError
                    }}</small>
                  </div>
                </div>

                <div class="col-lg-6">
                  <label class="form-label">GPS &amp; Pin Point</label>
                  <div class="evidence-box">
                    <div class="evidence-actions evidence-actions--primary">
                      <button
                        class="btn btn-outline-primary evidence-main-button"
                        type="button"
                        :disabled="locating"
                        @click="captureLocation"
                      >
                        <span
                          v-if="locating"
                          class="spinner-border spinner-border-sm me-2"
                        ></span>
                        <SolarIcon
                          v-else
                          name="map-point"
                          :size="18"
                          class="me-2"
                          color="currentColor"
                          secondary-color="currentColor"
                          :secondary-opacity="1"
                          aria-hidden="true"
                        />
                        {{
                          locating
                            ? "Mengambil lokasi..."
                            : hasLocation
                              ? "Cari ulang lokasi"
                              : "Cari lokasi saat ini"
                        }}
                      </button>
                      <button
                        v-if="hasLocation"
                        class="btn btn-outline-danger icon-button"
                        type="button"
                        aria-label="Hapus lokasi"
                        @click="clearLocation"
                      >
                        <vue-feather type="x" size="17"></vue-feather>
                      </button>
                    </div>
                    <div v-if="hasLocation" class="location-result">
                      <label
                        class="form-label mb-1"
                        :for="`${modalId}-location-address`"
                        >Alamat lokasi</label
                      >
                      <div v-if="resolvingAddress" class="address-loading">
                        <span class="spinner-border spinner-border-sm"></span>
                        <span>Mencari alamat...</span>
                      </div>
                      <textarea
                        v-else
                        :id="`${modalId}-location-address`"
                        v-model.trim="form.locationAddress"
                        class="form-control location-address-input"
                        rows="3"
                        placeholder="Alamat tidak ditemukan. Tulis atau revisi alamat lokasi di sini."
                      ></textarea>
                    </div>
                    <p v-else class="mb-0 text-muted">
                      Izin lokasi browser diperlukan.
                    </p>
                    <small v-if="locationError" class="text-danger">{{
                      locationError
                    }}</small>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div class="modal-footer border-0 pt-0">
            <button class="btn btn-light" type="button" data-bs-dismiss="modal">
              Batal
            </button>
            <button class="btn btn-primary" type="submit">
              {{
                isEditing
                  ? "Simpan Perubahan"
                  : `Simpan Tugas ${formMeta.shortLabel}`
              }}
            </button>
          </div>
        </form>
      </div>
    </div>
    <AddContactModal
      v-if="canAddContact && contactStore.contactState.openAddContactModal"
      @saved="selectCreatedContact"
    />
    <AppModal
      v-if="canAddProject && projectModalOpen"
      title="Tambah Peluang"
      :modal-open="projectModalOpen"
      size-class="modal-xl"
      dialog-class="modal-dialog-scrollable project-create-dialog"
      @close-modal="closeProjectModal"
    >
      <div class="modal-body" style="padding: 22px 24px 24px">
        <ProjectCreate
          modal-mode
          @cancel="closeProjectModal"
          @saved="selectCreatedProject"
        />
      </div>
    </AppModal>
  </div>

  <Teleport to="body">
    <div
      v-if="fullPhotoPreviewOpen"
      ref="fullPhotoPreviewRef"
      class="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Preview penuh foto bukti GPS"
      tabindex="-1"
      @click.self="closeFullPhotoPreview"
      @keydown.esc="closeFullPhotoPreview"
    >
      <div class="photo-lightbox__header">
        <div>
          <strong>Foto Bukti GPS</strong>
          <small>Watermark tersimpan di dalam file foto</small>
        </div>
        <button
          class="photo-lightbox__close"
          type="button"
          aria-label="Tutup preview foto"
          @click="closeFullPhotoPreview"
        >
          <vue-feather type="x" size="26"></vue-feather>
        </button>
      </div>
      <div class="photo-lightbox__content" @click.self="closeFullPhotoPreview">
        <img
          :src="photoPreview"
          class="photo-lightbox__image"
          alt="Foto bukti GPS ukuran penuh dengan watermark"
        />
      </div>
      <p class="photo-lightbox__hint">
        Klik area gelap atau tekan Esc untuk menutup.
      </p>
    </div>
  </Teleport>
</template>

<script lang="ts" setup>
import {
  computed,
  reactive,
  ref,
  watch,
  onBeforeUnmount,
  onMounted,
  nextTick,
  defineAsyncComponent,
} from "vue";
import { Modal } from "bootstrap";
import { useDebounceFn } from "@vueuse/core";
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from "vue-router";
import Swal from "sweetalert2";
import { initSelectField } from "@/core/data/common";
import type { DealOption } from "@/core/data/projectDeal";
import { projectTab } from "@/core/data/project";
import { useTask } from "@/store/task";
import { useContact } from "@/store/contact";
import { useContactPermissions } from "@/module/contacts/contactPermission";
import type { Contact } from "@/types/contacts";
import {
  geolocationErrorMessage,
  getCurrentPosition,
  reverseGeocodeAddress,
} from "@/services/geocoding";
import type { SelectField } from "@/types/common";
import type { TaskDetails, TaskKind, TaskPayload } from "@/types/tasks";
import { routes } from "@/router/routes";
import { confirmEditExit } from "@/utils/confirmEditExit";
import { showSaveSuccess } from "@/utils/feedback";
import { useTaskPermissions } from "@/module/task/taskPermission";
import { useProjectPermissions } from "@/module/project/projectPermission";
import type { Projects } from "@/types/project";

interface ProjectOption extends DealOption {
  id: number;
  status: string;
  hospital: DealOption | null;
  contacts: DealOption[];
  division: DealOption | null;
  products: DealOption[];
  serialNumber: string;
}

const props = withDefaults(
  defineProps<{
    taskType?: TaskKind;
    modalId?: string;
    task?: TaskDetails | null;
  }>(),
  {
    taskType: "sales",
    modalId: "taskmodel",
  },
);
const emit = defineEmits<{
  saved: [task: TaskDetails | null];
}>();

const Select = defineAsyncComponent(
  () => import("@/components/shared/formElements/Select.vue"),
);
const AddContactModal = defineAsyncComponent(
  () => import("@/module/contacts/AddContactModal.vue"),
);
const AppModal = defineAsyncComponent(
  () => import("@/components/shared/Modal.vue"),
);
const ProjectCreate = defineAsyncComponent(
  () => import("@/module/project/projectCreate/ProjectCreate.vue"),
);
const taskStore = useTask();
const contactStore = useContact();
const { canAddContact } = useContactPermissions();
const route = useRoute();
const router = useRouter();
const taskType = computed(() => props.taskType);
const modalId = computed(() => props.modalId);
const isEditing = computed(() => Boolean(props.task?.id));
const { canAddTask, canEditTask } = useTaskPermissions();
let editModalOpen = false;
let allowModalClose = false;
let confirmingModalClose = false;
let navigatingAway = false;

// Dropdown form (faskes, kontak, divisi, produk, peluang) di-hit sekali saja dan
// hanya saat modal dibuka — bukan saat halaman detail dibuka — supaya membuka
// detail tugas tidak ikut memanggil endpoint-endpoint khusus form ini.
let lookupsLoaded = false;
let lookupsRequest: Promise<unknown> | null = null;
function ensureTaskFormLookups() {
  if (lookupsLoaded) return Promise.resolve();
  if (!lookupsRequest) {
    lookupsRequest = Promise.resolve(taskStore.fetchTaskFormLookups())
      .then((result) => {
        lookupsLoaded = true;
        return result;
      })
      .catch((error) => {
        // Reset supaya pembukaan modal berikutnya bisa mencoba memuat ulang.
        lookupsRequest = null;
        throw error;
      });
  }
  return lookupsRequest;
}

const formMeta = computed(() =>
  taskType.value === "sales"
    ? {
        badge: isEditing.value ? "Edit Sales Activity" : "Sales Activity",
        title: isEditing.value ? "Edit Tugas Sales" : "Form Tugas Sales",
        shortLabel: "Sales",
        description:
          "Catat aktivitas dan perbarui stage peluang dalam satu form.",
      }
    : {
        badge: isEditing.value
          ? "Edit Application Specialist Activity"
          : "Application Specialist Activity",
        title: isEditing.value
          ? "Edit Tugas Application Specialist"
          : "Form Tugas Application Specialist",
        shortLabel: "App Specialist",
        description:
          "Catat pendampingan aplikasi, produk, dan perangkat dalam satu form.",
      },
);
const opportunityLabel = computed(() =>
  taskType.value === "sales" ? "Peluang" : "Terkait Peluang Sales?",
);

const activityCategoryOptions: DealOption[] = [
  { value: "prospecting", label: "Prospecting" },
  { value: "pengenalan", label: "Pengenalan" },
  { value: "pendekatan", label: "Pendekatan" },
  { value: "follow-up", label: "Follow Up" },
  { value: "presentasi-demo", label: "Presentasi/Demo" },
  { value: "kirim-penawaran", label: "Kirim Penawaran" },
  { value: "lainnya", label: "Lainnya: (Ketik Sendiri)" },
];

const categoryOptions = ref<DealOption[]>([...activityCategoryOptions]);

const stageOptions: DealOption[] = projectTab
  .filter((stage) => stage.value !== "all")
  .map((stage) => ({ value: stage.value, label: stage.title }));

function toLocalDateTimeValue(date: Date) {
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function currentScheduleMinimum() {
  const date = new Date();
  date.setSeconds(0, 0);
  return toLocalDateTimeValue(date);
}

function defaultSchedule() {
  // Otomatis terisi waktu user saat membuka form (tetap bisa diubah).
  return toLocalDateTimeValue(new Date());
}

function loggedInOwner() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null") as {
      name?: string;
    } | null;
    return user?.name?.trim() || "";
  } catch {
    return "";
  }
}

function initialForm() {
  return {
    category: initSelectField(),
    customCategory: "",
    owner: loggedInOwner(),
    hasProject: false,
    project: initSelectField(),
    hospital: initSelectField(),
    contact: initSelectField(),
    contactPhone: "",
    scheduledAt: defaultSchedule(),
    divisions: initSelectField(),
    products: initSelectField(),
    unrelatedProduct: false,
    pipeline: initSelectField(),
    notes: "",
    photo: null as File | null,
    latitude: 0,
    longitude: 0,
    locationAccuracy: 0,
    locationAddress: "",
    serialNumber: "",
  };
}

const form = reactive(initialForm());
const noDivision = ref(false);
const isTaskNameEditable = ref(false);
const hasManualTaskName = ref(false);
const manualTaskName = ref("");
const formSubmitted = ref(false);
const minimumSchedule = ref(currentScheduleMinimum());

// UI memisah tanggal & jam, tapi sumber kebenarannya tetap satu string
// `form.scheduledAt` (YYYY-MM-DDTHH:mm) supaya validasi & submit tidak berubah.
const minimumScheduleDate = computed(() => minimumSchedule.value.split("T")[0] ?? "");
const scheduleDate = computed({
  get: () => form.scheduledAt.split("T")[0] ?? "",
  set: (value: string) => {
    const time = form.scheduledAt.split("T")[1] || "00:00";
    form.scheduledAt = value ? `${value}T${time}` : "";
  },
});
// Jam & menit dipilih terpisah (format 24 jam: 0-23 / 0-59), bisa diketik manual.
function applyScheduleTime(hour: number, minute: number) {
  const hh = String(Math.min(Math.max(hour, 0), 23)).padStart(2, "0");
  const mm = String(Math.min(Math.max(minute, 0), 59)).padStart(2, "0");
  const date = form.scheduledAt.split("T")[0] || minimumScheduleDate.value;
  form.scheduledAt = date ? `${date}T${hh}:${mm}` : "";
}
const scheduleHour = computed(() => {
  const part = (form.scheduledAt.split("T")[1] || "").split(":")[0];
  return part ? String(Number(part)) : "";
});
const scheduleMinute = computed(() => {
  const part = (form.scheduledAt.split("T")[1] || "").split(":")[1];
  return part ? String(Number(part)) : "";
});
function currentHourPart(): number {
  const hour = Number.parseInt(
    (form.scheduledAt.split("T")[1] || "0:0").split(":")[0] || "0",
    10,
  );
  return Number.isNaN(hour) ? 0 : hour;
}
function currentMinutePart(): number {
  const minute = Number.parseInt(
    (form.scheduledAt.split("T")[1] || "0:0").split(":")[1] || "0",
    10,
  );
  return Number.isNaN(minute) ? 0 : minute;
}
// Input jam/menit dikontrol penuh: maksimal 2 digit, langsung di-clamp ke 0-23 /
// 0-59 di tiap ketikan, dan nilai di DOM dipaksa ikut hasil clamp (perlu karena
// kalau hasil clamp sama dengan nilai tersimpan, Vue tidak me-render ulang).
function onHourInput(event: Event) {
  const el = event.target as HTMLInputElement;
  const digits = el.value.replace(/\D/g, "").slice(0, 2);
  const hour = digits === "" ? 0 : Math.min(Number.parseInt(digits, 10), 23);
  applyScheduleTime(hour, currentMinutePart());
  el.value = digits === "" ? "" : String(hour);
}
function onMinuteInput(event: Event) {
  const el = event.target as HTMLInputElement;
  const digits = el.value.replace(/\D/g, "").slice(0, 2);
  const minute = digits === "" ? 0 : Math.min(Number.parseInt(digits, 10), 59);
  applyScheduleTime(currentHourPart(), minute);
  el.value = digits === "" ? "" : String(minute);
}
const scheduleValidationMessage = computed(() => {
  if (!form.scheduledAt) return "Tanggal dan waktu kunjungan wajib diisi.";
  const selectedTime = new Date(form.scheduledAt).getTime();
  if (Number.isNaN(selectedTime))
    return "Tanggal dan waktu kunjungan tidak valid.";
  // Tanggal & jam yang sudah terisi dengan benar dianggap valid (tidak lagi
  // memblokir waktu "masa lalu" supaya auto-fill waktu sekarang tidak salah tandai).
  return "";
});
const locating = ref(false);
const locationError = ref("");
const resolvingAddress = ref(false);
const photoPreview = ref("");
const fullPhotoPreviewOpen = ref(false);
const fullPhotoPreviewRef = ref<HTMLElement | null>(null);
const existingPhotoName = ref("");
const videoRef = ref<HTMLVideoElement | null>(null);
const cameraOpen = ref(false);
const cameraStarting = ref(false);
const capturingPhoto = ref(false);
const cameraError = ref("");
const hydrating = ref(false);
const confirmedProject = ref<ProjectOption | null>(null);
const lastLocationCapturedAt = ref(0);
let cameraStream: MediaStream | null = null;
let addressRequestId = 0;
let projectConfirmationRequestId = 0;
let restoringProjectSelection = false;

function refreshMinimumSchedule() {
  minimumSchedule.value = currentScheduleMinimum();
}

function normalizeRelation(value: string) {
  return value.trim().toLocaleLowerCase("id-ID");
}

// Opsi dropdown form langsung dari endpoint khusus task (taskStore.lookups),
// bukan dari projectStore/contactStore/hospitalStore.
const contactOptions = computed<DealOption[]>(() => taskStore.lookups.contact);
const hospitalOptions = computed<DealOption[]>(() => taskStore.lookups.faskes);
// Faskes dikunci hanya bila peluang "Ada" dan peluangnya sudah dipilih.
const hospitalLocked = computed(() => form.hasProject && Boolean(selectedProject.value));

const projectOptions = computed<ProjectOption[]>(() =>
  taskStore.lookups.peluang.map((peluang) => {
    const hospital: DealOption | null = peluang.companyName
      ? {
          value: peluang.companyId ?? peluang.companyName,
          label: peluang.companyName,
        }
      : null;
    const contacts: DealOption[] = peluang.contactName
      ? [
          {
            value: peluang.contactId ?? peluang.contactName,
            label: peluang.contactName,
          },
        ]
      : [];
    const division: DealOption | null = peluang.divisionCode
      ? {
          value: peluang.divisionCode,
          label: peluang.divisionName || peluang.divisionCode,
          code: peluang.divisionCode,
        }
      : null;
    // Produk peluang: utamakan product_codes (KodeBrg dari project_barang)
    // supaya value produk cocok dengan opsi master; kalau tidak ada, pakai
    // product_names (CSV) dan cocokkan by nama.
    const splitCsv = (value: string) =>
      value
        .split(/[,;|]/)
        .map((part) => part.trim())
        .filter(Boolean);

    const productCodes = splitCsv(peluang.productCodes || "");
    const productLabels = splitCsv(peluang.productNames || "");

    const products: DealOption[] = productCodes.length
      ? productCodes.map((code, index) => {
          const master = taskStore.lookups.produk.find(
            (product) =>
              normalizeRelation(String(product.value)) === normalizeRelation(code),
          );
          if (master) return master;
          return { value: code, label: productLabels[index] || code };
        })
      : productLabels.map(
          (name) =>
            taskStore.lookups.produk.find(
              (product) =>
                normalizeRelation(String(product.label)) === normalizeRelation(name),
            ) ?? { value: name, label: name },
        );
    // stage_name (label) dipetakan ke slug stage agar pipeline & auto-fill jalan.
    const status =
      stageOptions.find(
        (stage) =>
          normalizeRelation(String(stage.label)) ===
          normalizeRelation(peluang.stageName),
      )?.value ?? "";

    return {
      id: peluang.value,
      value: peluang.value,
      label: peluang.label,
      status: String(status),
      hospital,
      contacts,
      division,
      products,
      serialNumber: "",
    };
  }),
);

const backendSerialProjectOptions = computed(() =>
  projectOptions.value.filter((project) => project.serialNumber.trim()),
);
const serialProjectOptions = computed(() => backendSerialProjectOptions.value);

const selectedProject = computed(
  () => form.project.selected as ProjectOption | null,
);
const isAppSpecialistProject = computed(
  () => taskType.value === "app-specialist" && form.hasProject,
);
const showContextFields = computed(
  () => !form.hasProject || Boolean(selectedProject.value),
);
const availableContacts = computed(() => {
  if (!form.hasProject) {
    return [...contactOptions.value, ...createdContacts.value].filter(
      (contact, index, options) =>
        options.findIndex((item) => String(item.value) === String(contact.value)) === index,
    );
  }

  const projectContacts = selectedProject.value?.contacts ?? [];
  const seen = new Set<string>();
  return [...projectContacts, ...contactOptions.value, ...createdContacts.value].filter((contact) => {
    const key = String(contact.value);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
});
const createdContacts = ref<DealOption[]>([]);

function openContactModal() {
  const company = form.hospital.selected as DealOption | null;
  if (!company) return;
  contactStore.openContactModalForCompany({
    id: Number(company.value),
    name: company.label,
  });
}

// Tambah peluang langsung dari form tugas; peluang baru otomatis dipilih.
const { canAddProject } = useProjectPermissions();
const projectModalOpen = ref(false);
function openProjectModal() {
  projectModalOpen.value = true;
}
function closeProjectModal() {
  projectModalOpen.value = false;
}
async function selectCreatedProject(created: Projects | null) {
  projectModalOpen.value = false;
  if (!created) return;
  const name = created.dealName || created.projectName || "";
  await taskStore.searchTaskPeluang(name);
  const option = projectOptions.value.find(
    (project) => Number(project.value) === Number(created.id),
  );
  if (option) form.project = selectField(option);
}

async function selectCreatedContact(created: Contact) {
  const id = created.remoteId ?? created.id;
  const option: DealOption = {
    value: id,
    label: [created.firstName, created.lastName].filter(Boolean).join(" "),
  };
  createdContacts.value = [...createdContacts.value, option];
  form.contact = multiSelectField([...selectedContacts.value, option]);
  const companyId = Number((form.hospital.selected as DealOption | null)?.value);
  await taskStore.fetchTaskContacts(Number.isFinite(companyId) ? companyId : null);
}
// Divisi tugas = satu divisi (sama dengan form peluang); tetap array agar
// payload `divisions` & filter produk per divisi tidak berubah.
const selectedDivisions = computed<DealOption[]>(() => {
  const division = form.divisions.selected as DealOption | null;
  return division ? [division] : [];
});
const selectedContacts = computed<DealOption[]>(() => {
  return form.contact.selectedItems as DealOption[];
});
const selectedCompanyLabel = computed(() => {
  const selectedHospital = (form.hospital.selected as DealOption | null)?.label;
  if (selectedHospital) return selectedHospital;
  // Tanpa faskes terpilih, pakai faskes dari peluang yang dipilih.
  return selectedProject.value?.hospital?.label || "";
});
const selectedContactPhone = computed(() => {
  return selectedContacts.value
    .map((contact) =>
      taskStore.lookups.contact.find(
        (option) => String(option.value) === String(contact.value),
      )?.phone.trim() || "",
    )
    .join(", ");
});
const selectedProducts = computed(
  () => form.products.selectedItems as DealOption[],
);
// Daftar produk yang benar-benar sah untuk konteks saat ini (tanpa produk
// terpilih). Dipakai watcher divisi untuk memangkas pilihan yang tidak cocok.
const allowedProducts = computed<DealOption[]>(() => {
  // Tugas terkait peluang (app-specialist): produk mengikuti peluang.
  if (isAppSpecialistProject.value) {
    return selectedProject.value?.products ?? [];
  }
  // Produk mengikuti divisi: divisi harus dipilih dulu. Tanpa divisi, kosong.
  const divisionCodes = selectedDivisions.value
    .map((division) => String(division.value))
    .filter(Boolean);
  if (!divisionCodes.length) return [];
  return taskStore.lookups.produk.filter((product) =>
    divisionCodes.includes(String(product.divisiCode)),
  );
});

// Opsi yang ditampilkan: produk sah + produk yang sudah terpilih, supaya tag
// pilihan tetap tampil walau field produk dinonaktifkan (edit / terkait peluang)
// dan produknya tidak ada di daftar divisi/peluang saat ini.
const availableProducts = computed<DealOption[]>(() => {
  const options = allowedProducts.value;
  const seen = new Set(options.map((product) => String(product.value)));
  const extras = selectedProducts.value.filter(
    (product) => !seen.has(String(product.value)),
  );
  return extras.length ? [...options, ...extras] : options;
});
// Pencarian peluang & produk dijalankan di SERVER (prop remoteSearch pada Select).
// Endpoint tasks/project dan tasks/produk hanya mengembalikan sebagian baris
// (TOP-N / limit), jadi memfilter di FE akan melewatkan data yang memang tidak
// ikut terambil. Hirarki & hak akses tetap diberlakukan backend.
const debouncedPeluangSearch = useDebounceFn(
  (term: string) => void taskStore.searchTaskPeluang(term),
  400,
);
function onPeluangSearch(term: string) {
  void debouncedPeluangSearch(term);
}

const selectedDivisionCodes = computed(() =>
  selectedDivisions.value.map((division) => String(division.value)).filter(Boolean),
);

/**
 * Muat produk dari server sesuai divisi terpilih. Tanpa kata kunci, kode produk
 * yang sedang terpilih ikut diminta agar tag pilihan selalu punya opsi master
 * walau di luar batas limit.
 */
function loadProduk(term = "") {
  return taskStore.searchTaskProduk({
    search: term,
    divisiCodes: selectedDivisionCodes.value,
    codes: term
      ? []
      : selectedProducts.value.map((product) => String(product.value)).filter(Boolean),
  });
}

const debouncedProdukSearch = useDebounceFn((term: string) => void loadProduk(term), 400);
function onProdukSearch(term: string) {
  void debouncedProdukSearch(term);
}

// Pencarian faskes dijalankan di SERVER. Endpoint tasks/faskes hanya
// mengembalikan TOP-N baris (default 500 urut nama), jadi memfilter di FE
// akan melewatkan faskes yang memang tidak ikut terambil. Kirim pula id
// faskes yang sedang terpilih supaya tag pilihan tetap ada di daftar
// walau di luar batas limit.
function loadFaskes(term = "") {
  const selectedId = Number(
    (form.hospital.selected as DealOption | null)?.value ?? NaN,
  );
  return taskStore.searchTaskFaskes({
    search: term,
    ids: Number.isFinite(selectedId) && selectedId > 0 ? [selectedId] : [],
  });
}
const debouncedFaskesSearch = useDebounceFn(
  (term: string) => void loadFaskes(term),
  400,
);
function onFaskesSearch(term: string) {
  void debouncedFaskesSearch(term);
}

const hasLocation = computed(() => Boolean(form.latitude && form.longitude));
const isCustomCategory = computed(
  () => form.category.selected?.value === "lainnya",
);
const selectedCategoryLabel = computed(() =>
  isCustomCategory.value
    ? form.customCategory.trim()
    : String((form.category.selected as DealOption | null)?.label || ""),
);
const currentStageLabel = computed(
  () =>
    stageOptions.find((stage) => stage.value === selectedProject.value?.status)
      ?.label || "",
);
const generatedTaskName = computed(() => {
  const category = selectedCategoryLabel.value;
  const product = form.unrelatedProduct
    ? "Tidak Terkait Produk"
    : selectedProducts.value.map((item) => item.label).join(", ");
  return [category, product, selectedCompanyLabel.value]
    .filter(Boolean)
    .join("_");
});
const taskName = computed({
  get: () =>
    hasManualTaskName.value ? manualTaskName.value : generatedTaskName.value,
  set: (value: string) => {
    manualTaskName.value = value;
    hasManualTaskName.value = true;
  },
});

function toggleTaskNameEditing() {
  if (!isTaskNameEditable.value) {
    manualTaskName.value = taskName.value;
    hasManualTaskName.value = true;
  }
  isTaskNameEditable.value = !isTaskNameEditable.value;
}

function selectField(option: DealOption | null): SelectField {
  return {
    selected: option,
    selectedItems: [],
    data: option?.value ? String(option.value) : "",
    errorMessage: "",
    type: "dropdown",
  };
}

function multiSelectField(options: DealOption[]): SelectField {
  return {
    selected: null,
    selectedItems: options,
    data: options.map((option) => String(option.value)).join(","),
    errorMessage: "",
    type: "dropdown",
  };
}

function optionForLabel(
  options: DealOption[],
  label: string,
): DealOption | null {
  const normalized = normalizeRelation(label);
  if (!normalized) return null;
  return (
    options.find(
      (option) => normalizeRelation(String(option.label)) === normalized,
    ) ?? {
      value: label,
      label,
    }
  );
}

function optionsForLabels(
  options: DealOption[],
  labels: string[] = [],
): DealOption[] {
  return labels
    .map((label) => optionForLabel(options, label))
    .filter((option): option is DealOption => Boolean(option));
}

function contactLabels(value = "") {
  const exact = optionForLabel(contactOptions.value, value);
  if (
    exact &&
    contactOptions.value.some((option) => option.value === exact.value)
  )
    return [value];
  return value
    .split(/[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function toDateTimeLocal(value = "") {
  const normalized = value.trim().replace(" ", "T");
  const match = normalized.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  if (match?.[1]) return match[1];
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return defaultSchedule();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

async function hydrateForm(task: TaskDetails) {
  hydrating.value = true;
  confirmedProject.value = null;
  lastLocationCapturedAt.value = 0;
  isTaskNameEditable.value = false;
  hasManualTaskName.value = false;
  manualTaskName.value = "";
  Object.assign(form, initialForm());

  const category = categoryOptions.value.find(
    (option) =>
      normalizeRelation(String(option.label)) ===
      normalizeRelation(task.category || ""),
  );
  form.category = selectField(
    category ??
      categoryOptions.value.find((item) => item.value === "lainnya") ??
      null,
  );
  form.customCategory = category ? "" : task.category || "";
  form.owner = task.owner || loggedInOwner();
  form.hasProject = Boolean(task.projectId || task.projectName);

  // Pastikan faskes milik tugas (bila ada id-nya) ikut dalam lookup — endpoint
  // tasks/faskes dibatasi TOP-N urut nama, jadi faskes di luar halaman
  // pertama bisa tidak termuat pada initial lookups.
  const hospitalIdFromTask = Number(task.hospitalId ?? NaN);
  if (
    Number.isFinite(hospitalIdFromTask) &&
    hospitalIdFromTask > 0 &&
    !hospitalOptions.value.some(
      (option) => Number(option.value) === hospitalIdFromTask,
    )
  ) {
    await taskStore.searchTaskFaskes({ ids: [hospitalIdFromTask] });
  }

  const hospital =
    (Number.isFinite(hospitalIdFromTask) && hospitalIdFromTask > 0
      ? hospitalOptions.value.find(
          (option) => Number(option.value) === hospitalIdFromTask,
        )
      : null) ??
    optionForLabel(
      hospitalOptions.value,
      task.hospital || task.subtitle || "",
    );
  const contacts = optionsForLabels(
    contactOptions.value,
    contactLabels(task.contact),
  );
  const divisions = optionsForLabels(
    taskStore.lookups.divisi,
    task.divisions,
  );
  // Produk dimuat per divisi dari server, jadi muat dulu produk divisi tugas ini
  // sebelum mencocokkan nama produk yang tersimpan.
  const taskDivisionCodes = divisions
    .map((division) => String(division.value))
    .filter(Boolean);
  if (taskDivisionCodes.length) {
    await taskStore.searchTaskProduk({ divisiCodes: taskDivisionCodes });
  }
  const products = optionsForLabels(taskStore.lookups.produk, task.products);

  if (form.hasProject) {
    const project = projectOptions.value.find(
      (option) =>
        option.id === task.projectId || option.label === task.projectName,
    ) ?? {
      id: task.projectId ?? 0,
      value: task.projectId ?? task.projectName ?? "",
      label: task.projectName || `Peluang #${task.projectId}`,
      status: task.stageFrom || task.stageTo || "",
      hospital,
      contacts,
      division: divisions[0] ?? null,
      products,
      serialNumber: task.serialNumber || "",
    };
    form.project = selectField(project);
    confirmedProject.value = project;
  }

  form.hospital = selectField(hospital);
  form.contact = multiSelectField(contacts);
  form.contactPhone = task.contactPhone || "";
  form.scheduledAt = toDateTimeLocal(task.scheduledAt || task.dueDate);
  // Tugas lama bisa punya beberapa divisi; form kini satu divisi -> ambil yang pertama.
  form.divisions = selectField(divisions[0] ?? null);
  noDivision.value = !form.hasProject && !divisions.length;
  // Tugas terkait peluang: field produk dinonaktifkan (mengikuti peluang), jadi
  // kalau tugas belum menyimpan produknya sendiri, isi dari produk peluang
  // supaya form tidak terjebak "wajib diisi" tanpa bisa diubah.
  const projectProducts =
    (form.project.selected as ProjectOption | null)?.products ?? [];
  form.products = multiSelectField(
    products.length || !form.hasProject ? products : projectProducts,
  );
  form.unrelatedProduct = form.hasProject
    ? false
    : Boolean(task.unrelatedProduct);
  form.pipeline = selectField(
    stageOptions.find((stage) => stage.value === task.stageTo) ?? null,
  );
  form.notes = task.description || "";
  form.latitude = task.latitude || 0;
  form.longitude = task.longitude || 0;
  form.locationAccuracy = task.locationAccuracy || 0;
  form.locationAddress = task.locationAddress || "";
  // Backend menyimpan koordinat (gps_coordinates) tapi tidak selalu menyimpan
  // teks alamat. Saat buka form update, kalau alamat kosong padahal lat/long
  // tersedia, lakukan reverse-geocode supaya textarea alamat ikut terisi dan
  // user tidak perlu menulis ulang manual.
  if (
    !form.locationAddress &&
    Number.isFinite(form.latitude) &&
    Number.isFinite(form.longitude) &&
    form.latitude !== 0 &&
    form.longitude !== 0
  ) {
    void resolveLocationAddress(form.latitude, form.longitude);
  }
  form.serialNumber = task.serialNumber || "";
  form.photo = null;
  const savedTaskName = task.title?.trim() || "";
  if (savedTaskName && savedTaskName !== generatedTaskName.value) {
    manualTaskName.value = savedTaskName;
    hasManualTaskName.value = true;
  }
  existingPhotoName.value = task.photoName || "";
  photoPreview.value = task.photoUrl || "";
  formSubmitted.value = false;

  await nextTick();
  hydrating.value = false;
}

watch(
  () => form.category.selected,
  () => {
    if (!isCustomCategory.value) form.customCategory = "";
  },
);

watch(
  () => form.project.selected,
  async () => {
    if (hydrating.value || restoringProjectSelection) return;
    const project = selectedProject.value;
    if (!project) {
      projectConfirmationRequestId += 1;
      confirmedProject.value = null;
      clearProjectDetails();
      return;
    }

    if (taskType.value === "app-specialist") {
      const requestId = ++projectConfirmationRequestId;
      const previousProject = confirmedProject.value;
      const confirmation = await Swal.fire({
        icon: "question",
        title: "Konfirmasi Serial Number",
        html: projectConfirmationSummary(project),
        showCancelButton: true,
        confirmButtonText: "Gunakan",
        cancelButtonText: "Batal",
        confirmButtonColor: "var(--theme-default)",
        reverseButtons: true,
        focusCancel: true,
      });

      if (requestId !== projectConfirmationRequestId) return;
      if (!confirmation.isConfirmed) {
        restoringProjectSelection = true;
        form.project = selectField(previousProject);
        await nextTick();
        restoringProjectSelection = false;
        return;
      }
      confirmedProject.value = project;
    }

    applyProjectDetails(project);
  },
);

function clearProjectDetails() {
  form.pipeline = initSelectField();
  form.hospital = initSelectField();
  form.contact = initSelectField();
  form.contactPhone = "";
  form.divisions = initSelectField();
  form.products = initSelectField();
  form.unrelatedProduct = false;
  form.serialNumber = "";
}

function applyProjectDetails(project: ProjectOption) {
  form.hospital = selectField(project.hospital);
  form.contact = multiSelectField(project.contacts);
  form.divisions = selectField(project.division);
  form.products = multiSelectField(project.products);
  form.unrelatedProduct = false;
  const currentStage =
    stageOptions.find((stage) => stage.value === project.status) ?? null;
  form.pipeline = selectField(currentStage);
  form.serialNumber = project.serialNumber;
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function projectConfirmationSummary(project: ProjectOption) {
  const rows = [
    ["Serial Number", project.serialNumber],
    ["Peluang Sales", project.label],
    ["Faskes", project.hospital?.label || "-"],
    [
      "Kontak",
      project.contacts.map((contact) => contact.label).join(", ") || "-",
    ],
    ["Divisi", project.division?.label || "-"],
    [
      "Produk",
      project.products.map((product) => product.label).join(", ") || "-",
    ],
  ];

  return `<div style="margin-top:8px;text-align:left">
    <p style="margin:0 0 12px;color:#64748b">Pastikan data peluang Sales berikut sudah sesuai.</p>
    <div style="overflow:hidden;border:1px solid #e2e8f0;border-radius:10px">
      ${rows
        .map(
          ([
            label,
            value,
          ]) => `<div style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:12px;padding:9px 12px;border-bottom:1px solid #edf2f7">
            <span style="color:#64748b">${escapeHtml(label)}</span>
            <span style="overflow-wrap:anywhere;color:#1e293b;font-weight:600">${escapeHtml(value)}</span>
          </div>`,
        )
        .join("")}
    </div>
  </div>`;
}

watch(
  () => form.hasProject,
  () => {
    if (hydrating.value) return;
    projectConfirmationRequestId += 1;
    confirmedProject.value = null;
    form.project = initSelectField();
    clearProjectDetails();
  },
);

watch(selectedContactPhone, (phone) => {
  if (!hydrating.value) form.contactPhone = phone;
});

// Dropdown kontak difilter faskes terpilih (tetap kontak milik sendiri).
// Faskes kosong => kembali ke seluruh kontak milik sendiri.
watch(
  () => (form.hospital.selected as DealOption | null)?.value ?? null,
  async (hospitalValue) => {
    if (hydrating.value) return;
    const companyId = Number(hospitalValue);
    await taskStore.fetchTaskContacts(
      Number.isFinite(companyId) && companyId > 0 ? companyId : null,
    );

    // Tugas terkait peluang: kontaknya mengikuti peluang, jangan dipangkas.
    if (form.hasProject) return;

    // Buang kontak terpilih yang tidak lagi tersedia untuk faskes ini.
    const validValues = new Set(
      contactOptions.value.map((contact) => String(contact.value)),
    );
    const stillValid = selectedContacts.value.filter((contact) =>
      validValues.has(String(contact.value)),
    );
    if (stillValid.length === selectedContacts.value.length) return;
    form.contact = multiSelectField(stillValid);
  },
);

// Divisi berubah => muat produk divisi itu dari server LEBIH DULU, baru pangkas
// produk terpilih yang tidak cocok. Kalau dipangkas sebelum opsi baru tiba,
// pilihan yang sebenarnya sah akan terhapus karena daftar opsi masih kosong.
watch(
  () => selectedDivisionCodes.value.join(","),
  async (codes) => {
    if (hydrating.value) return;
    if (codes) await loadProduk();
    if (hydrating.value) return;

    const validValues = new Set(
      allowedProducts.value.map((product) => product.value),
    );
    const validSelection = selectedProducts.value.filter((product) =>
      validValues.has(product.value),
    );
    if (validSelection.length !== selectedProducts.value.length) {
      form.products = multiSelectField(validSelection);
    }
  },
);

watch(
  () => noDivision.value,
  (none) => {
    if (none) {
      form.divisions = initSelectField();
      form.products = initSelectField();
      form.unrelatedProduct = true;
    }
  },
);

watch(
  () => form.unrelatedProduct,
  (unrelated) => {
    if (hydrating.value) return;
    if (unrelated) form.products = initSelectField();
  },
);

function stopCamera() {
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
  if (videoRef.value) videoRef.value.srcObject = null;
  cameraOpen.value = false;
  cameraStarting.value = false;
}

async function openCamera() {
  cameraError.value = "";
  stopCamera();
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraError.value = "Browser ini tidak mendukung akses kamera langsung.";
    return;
  }

  cameraStarting.value = true;
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    cameraOpen.value = true;
    await nextTick();
    if (videoRef.value) {
      videoRef.value.srcObject = cameraStream;
      await videoRef.value.play();
    }
  } catch {
    stopCamera();
    cameraError.value =
      "Kamera tidak dapat dibuka. Pastikan izin kamera sudah diberikan.";
  } finally {
    cameraStarting.value = false;
  }
}

function clampNumber(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

function formatWatermarkTime(timestamp: Date) {
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(timestamp);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${value("day")} ${value("month")} ${value("year")}, ${value("hour")}:${value("minute")}:${value("second")} WIB`;
}

function shortenCanvasText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  if (context.measureText(text).width <= maxWidth) return text;
  let shortened = text;
  while (
    shortened.length > 1 &&
    context.measureText(`${shortened}...`).width > maxWidth
  ) {
    shortened = shortened.slice(0, -1);
  }
  return `${shortened.trimEnd()}...`;
}

function wrapCanvasText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines: string[] = [];
  let currentLine = "";
  for (const [index, word] of words.entries()) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (context.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
      continue;
    }
    if (lines.length === maxLines - 1) {
      const remainder = [currentLine, ...words.slice(index)]
        .filter(Boolean)
        .join(" ");
      lines.push(shortenCanvasText(context, `${remainder}...`, maxWidth));
      return lines;
    }
    if (currentLine) lines.push(currentLine);
    currentLine = word;
  }
  if (currentLine && lines.length < maxLines)
    lines.push(shortenCanvasText(context, currentLine, maxWidth));
  return lines;
}

function drawPhotoWatermark(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  capturedAt: Date,
  gpsVerified: boolean,
) {
  const width = canvas.width;
  const height = canvas.height;
  const referenceSize = Math.min(width, height);
  const padding = clampNumber(referenceSize * 0.035, 14, 48);
  const titleSize = clampNumber(referenceSize * 0.034, 16, 42);
  const metaSize = clampNumber(referenceSize * 0.022, 12, 27);
  const titleLineHeight = titleSize * 1.35;
  const metaLineHeight = metaSize * 1.45;
  const maxTextWidth = width - padding * 2;
  const coordinateText = gpsVerified
    ? `LAT: ${form.latitude.toFixed(6)}, LNG: ${form.longitude.toFixed(6)}`
    : "LAT: -, LNG: -";
  const timestampText = formatWatermarkTime(capturedAt);
  const ownerText = [
    form.owner || loggedInOwner() || "User CRM",
    selectedCompanyLabel.value ||
      selectedCategoryLabel.value ||
      "Aktivitas CRM",
  ].join("  •  ");

  const rootStyles = getComputedStyle(document.documentElement);
  const watermarkFontFamily =
    rootStyles.getPropertyValue("--app-font-family").trim() ||
    "'Montserrat', sans-serif";

  context.save();
  context.font = `500 ${metaSize}px ${watermarkFontFamily}`;
  const timeAndCoordinate = `${timestampText}  |  ${coordinateText}`;
  const detailLines =
    context.measureText(timeAndCoordinate).width <= maxTextWidth
      ? [timeAndCoordinate]
      : [timestampText, coordinateText];
  detailLines.push(shortenCanvasText(context, ownerText, maxTextWidth));
  const addressLines = wrapCanvasText(
    context,
    form.locationAddress || "Alamat lokasi belum tersedia",
    maxTextWidth,
    2,
  );
  const metadataLines = [...detailLines, ...addressLines];
  const overlayHeight = Math.min(
    height,
    padding * 2 + titleLineHeight + metadataLines.length * metaLineHeight,
  );
  const overlayTop = height - overlayHeight;
  const watermarkPrimary =
    rootStyles.getPropertyValue("--app-primary").trim() || "#16b9e8";
  const watermarkSecondary =
    rootStyles.getPropertyValue("--app-secondary").trim() || "#25b9e6";
  const gradient = context.createLinearGradient(0, overlayTop, 0, height);
  gradient.addColorStop(0, "rgba(5, 18, 32, 0.72)");
  gradient.addColorStop(1, "rgba(5, 18, 32, 0.96)");
  context.fillStyle = gradient;
  context.fillRect(0, overlayTop, width, overlayHeight);

  context.fillStyle = watermarkPrimary;
  context.fillRect(
    0,
    overlayTop,
    width,
    clampNumber(referenceSize * 0.004, 2, 6),
  );

  let cursorY = overlayTop + padding + titleSize;
  const brandText = "SIAPCRM MHJ";
  context.font = `700 ${titleSize}px ${watermarkFontFamily}`;
  context.fillStyle = watermarkSecondary;
  context.fillText(brandText, padding, cursorY);

  const brandWidth = context.measureText(brandText).width;
  const statusX = padding + brandWidth + metaSize * 1.7;
  const dotRadius = Math.max(3, metaSize * 0.22);
  context.beginPath();
  context.arc(
    statusX - metaSize * 0.72,
    cursorY - metaSize * 0.32,
    dotRadius,
    0,
    Math.PI * 2,
  );
  context.fillStyle = gpsVerified ? "#37d99a" : "#f6ad55";
  context.fill();
  context.font = `700 ${metaSize}px ${watermarkFontFamily}`;
  context.fillStyle = gpsVerified ? "#37d99a" : "#f6ad55";
  context.fillText(
    gpsVerified ? "LIVE GPS VERIFIED" : "GPS TIDAK TERSEDIA",
    statusX,
    cursorY,
  );

  cursorY += titleLineHeight;
  context.font = `500 ${metaSize}px ${watermarkFontFamily}`;
  for (const [index, line] of metadataLines.entries()) {
    context.fillStyle =
      index === metadataLines.length - 1 ? "#cbd5e1" : "#f8fafc";
    context.fillText(
      shortenCanvasText(context, line, maxTextWidth),
      padding,
      cursorY,
    );
    cursorY += metaLineHeight;
  }
  context.restore();
}

async function primePhotoLocation() {
  // Dipanggil saat form dibuka: siapkan lokasi (GPS + alamat) untuk watermark
  // live photo, supaya tombol "Ambil Foto" tinggal memakai lokasi yang sudah ada.
  if (hasLocation.value) return;
  try {
    const position = await getCurrentPosition();
    form.latitude = position.coords.latitude;
    form.longitude = position.coords.longitude;
    form.locationAccuracy = position.coords.accuracy;
    lastLocationCapturedAt.value = Date.now();
    await resolveLocationAddress(
      position.coords.latitude,
      position.coords.longitude,
    );
  } catch {
    // Diamkan — user masih bisa pakai tombol "Cari lokasi" manual.
  }
}

async function capturePhoto() {
  const video = videoRef.value;
  if (!video?.videoWidth || !video.videoHeight) {
    cameraError.value = "Kamera belum siap. Silakan coba beberapa saat lagi.";
    return;
  }

  capturingPhoto.value = true;
  cameraError.value = "";
  const capturedAt = new Date();
  try {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas tidak tersedia.");

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    // Foto berdiri sendiri: pakai lokasi yang sudah disiapkan saat form dibuka
    // atau lewat tombol "Cari lokasi". Tombol foto TIDAK memicu GPS/pin point.
    const gpsVerified = hasLocation.value;
    drawPhotoWatermark(context, canvas, capturedAt, gpsVerified);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) throw new Error("Blob foto tidak tersedia.");

    form.photo = new File([blob], `live-photo-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    existingPhotoName.value = form.photo.name;
    if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
    photoPreview.value = URL.createObjectURL(form.photo);
    stopCamera();
  } catch {
    cameraError.value = "Foto gagal diproses. Silakan coba lagi.";
  } finally {
    capturingPhoto.value = false;
  }
}

async function openFullPhotoPreview() {
  if (!photoPreview.value) return;
  fullPhotoPreviewOpen.value = true;
  await nextTick();
  fullPhotoPreviewRef.value?.focus();
}

function closeFullPhotoPreview() {
  fullPhotoPreviewOpen.value = false;
}

function removePhoto() {
  closeFullPhotoPreview();
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  form.photo = null;
  existingPhotoName.value = "";
  photoPreview.value = "";
  cameraError.value = "";
}

async function resolveLocationAddress(latitude: number, longitude: number) {
  const requestId = ++addressRequestId;
  resolvingAddress.value = true;
  form.locationAddress = "";
  try {
    const address = await reverseGeocodeAddress(latitude, longitude);
    if (requestId !== addressRequestId) return;
    form.locationAddress = address;
    if (!form.locationAddress) {
      locationError.value =
        "Alamat tidak ditemukan. Silakan isi alamat lokasi secara manual.";
    }
  } catch {
    if (requestId !== addressRequestId) return;
    locationError.value =
      "Lokasi ditemukan, tetapi alamat gagal dimuat. Silakan isi secara manual.";
  } finally {
    if (requestId === addressRequestId) resolvingAddress.value = false;
  }
}

async function captureLocation() {
  locationError.value = "";
  locating.value = true;
  try {
    const position = await getCurrentPosition();
    form.latitude = position.coords.latitude;
    form.longitude = position.coords.longitude;
    form.locationAccuracy = position.coords.accuracy;
    lastLocationCapturedAt.value = Date.now();
    await resolveLocationAddress(
      position.coords.latitude,
      position.coords.longitude,
    );
  } catch (error) {
    locationError.value = geolocationErrorMessage(error);
  } finally {
    locating.value = false;
  }
}

function clearLocation() {
  addressRequestId += 1;
  resolvingAddress.value = false;
  form.latitude = 0;
  form.longitude = 0;
  form.locationAccuracy = 0;
  form.locationAddress = "";
  lastLocationCapturedAt.value = 0;
  locationError.value = "";
}

function validateForm() {
  const errors: string[] = [];
  const categoryMissing = !form.category.selected;
  const projectMissing = form.hasProject && !selectedProject.value;
  const contactMissing = !selectedContacts.value.length;
  const divisionMissing =
    !isAppSpecialistProject.value && !noDivision.value && !selectedDivisions.value.length;
  const productMissing =
    !isAppSpecialistProject.value &&
    !noDivision.value &&
    !form.unrelatedProduct &&
    !selectedProducts.value.length;
  const hospitalMissing =
    !isAppSpecialistProject.value && !selectedCompanyLabel.value;
  const pipelineMissing =
    taskType.value === "sales" && form.hasProject && !form.pipeline.selected;
  const serialNumberMissing =
    taskType.value === "app-specialist" && !form.serialNumber;

  form.category.errorMessage = categoryMissing ? "Kategori wajib dipilih." : "";
  form.project.errorMessage = projectMissing
    ? taskType.value === "app-specialist"
      ? "Serial number wajib dipilih."
      : "Peluang wajib dipilih."
    : "";
  form.contact.errorMessage = contactMissing ? "Kontak wajib dipilih." : "";
  form.divisions.errorMessage = divisionMissing ? "Divisi wajib dipilih." : "";
  form.products.errorMessage = productMissing ? "Product wajib dipilih." : "";
  form.pipeline.errorMessage = pipelineMissing
    ? "Pipeline peluang wajib dipilih."
    : "";
  form.hospital.errorMessage = hospitalMissing ? "Faskes wajib dipilih." : "";

  if (categoryMissing) errors.push("Kategori wajib dipilih.");
  if (isCustomCategory.value && !form.customCategory)
    errors.push("Kategori lainnya wajib diisi.");
  if (!form.owner)
    errors.push(`Owner ${formMeta.value.shortLabel} tidak tersedia.`);
  if (projectMissing)
    errors.push(
      taskType.value === "app-specialist"
        ? "Serial number wajib dipilih."
        : "Peluang wajib dipilih.",
    );
  if (hospitalMissing) errors.push("Faskes wajib dipilih.");
  if (contactMissing) errors.push("Kontak wajib dipilih.");
  if (scheduleValidationMessage.value)
    errors.push(scheduleValidationMessage.value);
  if (divisionMissing) errors.push("Minimal satu divisi wajib dipilih.");
  if (productMissing)
    errors.push(
      "Pilih minimal satu product atau centang Tidak Terkait Produk Tertentu.",
    );
  if (pipelineMissing) errors.push("Pipeline peluang wajib dipilih.");
  if (serialNumberMissing) errors.push("Serial number wajib diisi.");
  return errors;
}

async function submitTask() {
  if (isEditing.value ? !canEditTask.value : !canAddTask.value) return;
  refreshMinimumSchedule();
  formSubmitted.value = true;
  const errors = validateForm();
  if (errors.length) {
    await Swal.fire({
      icon: "warning",
      title: "Lengkapi dulu formnya",
      html: `<ul style="text-align:left;margin:0;padding-left:1.25em">${errors
        .map((message) => `<li>${escapeHtml(message)}</li>`)
        .join("")}</ul>`,
      confirmButtonText: "Mengerti",
      confirmButtonColor: "var(--theme-default)",
    });
    return;
  }

  const project = selectedProject.value;
  const stageTo =
    taskType.value === "sales"
      ? String(form.pipeline.selected?.value ?? "")
      : "";
  const payload: TaskPayload = {
    taskType: taskType.value,
    title: taskName.value,
    category: selectedCategoryLabel.value,
    owner: form.owner,
    assignedId: props.task?.assignedId ?? null,
    projectId: form.hasProject
      ? project?.id || props.task?.projectId || null
      : null,
    projectName: form.hasProject
      ? (project?.label ?? props.task?.projectName ?? "")
      : "",
    hospital: selectedCompanyLabel.value,
    contact: selectedContacts.value
      .map((item) => String(item.label))
      .join(", "),
    contactPhone: selectedContactPhone.value,
    scheduledAt: form.scheduledAt,
    divisions: selectedDivisions.value.map((item) => String(item.label)),
    products: selectedProducts.value.map((item) => String(item.label)),
    // Kirim pasangan kode+nama untuk tabel anak task_barangs di BE. value produk =
    // KodeBrg, label = NamaBrg (dari taskStore.lookups.produk).
    productItems: selectedProducts.value.map((item) => ({
      kode: String(item.value ?? ""),
      nama: String(item.label ?? ""),
    })),
    unrelatedProduct: form.unrelatedProduct,
    stageFrom: form.hasProject
      ? (project?.status ?? props.task?.stageFrom ?? "")
      : "",
    stageTo,
    notes: form.notes,
    photo: form.photo,
    photoName: form.photo?.name ?? existingPhotoName.value,
    latitude: form.latitude,
    longitude: form.longitude,
    locationAccuracy: form.locationAccuracy,
    locationAddress: form.locationAddress,
    serialNumber: form.serialNumber,
  };
  let result;
  try {
    result =
      isEditing.value && props.task
        ? await taskStore.updateTask({ ...payload, id: props.task.id })
        : await taskStore.createTask(payload);
  } catch {
    await Swal.fire({
      icon: "error",
      text:
        taskStore.error ??
        (isEditing.value
          ? "Perubahan tugas gagal disimpan. Silakan coba lagi."
          : "Tugas gagal disimpan. Silakan coba lagi."),
      confirmButtonColor: "var(--theme-default)",
    });
    return;
  }

  if (!result) {
    await Swal.fire({
      icon: "error",
      text: isEditing.value
        ? "Perubahan tugas gagal disimpan. Silakan coba lagi."
        : "Tugas gagal disimpan. Silakan coba lagi.",
      confirmButtonColor: "var(--theme-default)",
    });
    return;
  }

  const stageChanged =
    taskType.value === "sales" && project && project.status !== stageTo;
  const modalElement = document.getElementById(modalId.value);
  allowModalClose = true;
  if (modalElement) Modal.getOrCreateInstance(modalElement).hide();

  await showSaveSuccess({
    entity: `Tugas ${formMeta.value.shortLabel}`,
    action: isEditing.value ? "updated" : "created",
    text: stageChanged
      ? `Tugas berhasil disimpan dan stage ${project.label} diperbarui ke ${String(form.pipeline.selected?.label)}.`
      : undefined,
  });

  emit("saved", result);
  if (!isEditing.value) resetForm();
}

function resetForm() {
  stopCamera();
  createdContacts.value = [];
  closeFullPhotoPreview();
  projectConfirmationRequestId += 1;
  confirmedProject.value = null;
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  Object.assign(form, initialForm());
  noDivision.value = false;
  isTaskNameEditable.value = false;
  hasManualTaskName.value = false;
  manualTaskName.value = "";
  lastLocationCapturedAt.value = 0;
  photoPreview.value = "";
  existingPhotoName.value = "";
  locationError.value = "";
  cameraError.value = "";
  formSubmitted.value = false;
}

function handleModalHidden() {
  stopCamera();
  closeFullPhotoPreview();
  isTaskNameEditable.value = false;
  editModalOpen = false;
  if (
    isEditing.value &&
    !navigatingAway &&
    route.path.toLowerCase() === routes.App.Task.toLowerCase() &&
    String(route.query.edit ?? "") === "1"
  ) {
    const query = { ...route.query };
    delete query.edit;
    void router.replace({ path: routes.App.Task, query });
  }
  allowModalClose = false;
  navigatingAway = false;
  // Kosongkan form setiap kali modal benar-benar tertutup (Batal, X, atau
  // backdrop click). Pada mode edit, next time modal dibuka handleModalShow
  // akan memanggil hydrateForm(props.task) sehingga data terisi kembali
  // dari server — jadi aman di-reset di sini.
  resetForm();
}

async function handleModalShow() {
  const allowed = isEditing.value ? canEditTask.value : canAddTask.value;
  if (!allowed) {
    const modalElement = document.getElementById(modalId.value);
    if (modalElement) {
      window.setTimeout(() => Modal.getOrCreateInstance(modalElement).hide(), 0);
    }
    return;
  }
  refreshMinimumSchedule();
  // Siapkan lokasi watermark begitu form dibuka (baik tugas baru maupun edit).
  void primePhotoLocation();
  // Muat opsi dropdown form tepat saat modal dibuka. Untuk tugas baru tidak perlu
  // ditunggu (field mulai kosong), untuk edit harus selesai dulu sebelum hydrate.
  const lookupsReady = ensureTaskFormLookups();
  if (!props.task) {
    void lookupsReady;
    return;
  }
  editModalOpen = true;
  allowModalClose = false;
  navigatingAway = false;
  if (String(route.query.edit ?? "") !== "1") {
    void router.push({
      path: routes.App.Task,
      query: { ...route.query, edit: "1" },
    });
  }
  try {
    await lookupsReady;
  } catch {
    // Error sudah ditangani di store (state error); tetap lanjut hydrate dengan
    // data yang ada supaya form tidak macet.
  }
  await hydrateForm(props.task);
}

/** True kalau user sudah mengisi minimal satu field selain default awal. */
function isFormDirty(): boolean {
  if (manualTaskName.value.trim()) return true;
  if (form.customCategory.trim()) return true;
  if (form.contactPhone.trim()) return true;
  if (form.notes.trim()) return true;
  if (form.serialNumber.trim()) return true;
  if (form.locationAddress.trim()) return true;
  if (form.category.selected) return true;
  if (form.project.selected) return true;
  if (form.hospital.selected) return true;
  if (form.contact.selectedItems.length) return true;
  if (form.pipeline.selected) return true;
  const divisionsSelected = form.divisions.selected;
  if (
    Array.isArray(divisionsSelected)
      ? divisionsSelected.length
      : divisionsSelected
  )
    return true;
  const productsSelected = form.products.selected;
  if (
    Array.isArray(productsSelected) ? productsSelected.length : productsSelected
  )
    return true;
  if (form.unrelatedProduct) return true;
  if (form.hasProject) return true;
  if (form.photo) return true;
  if (form.latitude || form.longitude) return true;
  return false;
}

async function confirmTaskExit(): Promise<boolean> {
  if (isEditing.value) return confirmEditExit();

  const result = await Swal.fire({
    icon: "warning",
    title: "Batalkan input tugas baru?",
    text: "Data yang sudah diisi akan hilang.",
    showCancelButton: true,
    confirmButtonText: "Ya, keluar",
    cancelButtonText: "Lanjut mengisi",
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "var(--theme-default)",
    reverseButtons: true,
    focusCancel: true,
  });
  return result.isConfirmed;
}

function handleModalHide(event: Event) {
  if (allowModalClose) return;
  // Kalau form masih pristine (user baru saja buka modal, belum isi apa-apa),
  // close langsung tanpa konfirmasi — konfirmasi hanya untuk mencegah data
  // input tidak sengaja hilang.
  if (!isFormDirty()) return;
  event.preventDefault();
  if (confirmingModalClose) return;

  confirmingModalClose = true;
  void confirmTaskExit()
    .then((confirmed) => {
      if (!confirmed) return;
      allowModalClose = true;
      const modalElement = document.getElementById(modalId.value);
      if (modalElement) Modal.getOrCreateInstance(modalElement).hide();
    })
    .finally(() => {
      confirmingModalClose = false;
    });
}

async function confirmTaskNavigation() {
  if (!isEditing.value || !editModalOpen || allowModalClose) return true;
  const confirmed = await confirmEditExit();
  if (!confirmed) return false;

  navigatingAway = true;
  allowModalClose = true;
  const modalElement = document.getElementById(modalId.value);
  if (modalElement) Modal.getOrCreateInstance(modalElement).hide();
  return true;
}

onBeforeRouteUpdate((to, from) => {
  const leavingEdit =
    String(from.query.edit ?? "") === "1" &&
    String(to.query.edit ?? "") !== "1";
  return leavingEdit ? confirmTaskNavigation() : true;
});
onBeforeRouteLeave((_to, _from) => confirmTaskNavigation());

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!isEditing.value || !editModalOpen) return;
  event.preventDefault();
  event.returnValue = "";
}

onMounted(() => {
  // Dropdown form TIDAK di-hit di sini. Endpoint lookup hanya dipanggil saat modal
  // benar-benar dibuka (lihat handleModalShow), sehingga membuka halaman detail
  // tugas tidak ikut memicu endpoint faskes/kontak/divisi/produk/peluang.
  const modalElement = document.getElementById(modalId.value);
  modalElement?.addEventListener("hide.bs.modal", handleModalHide);
  modalElement?.addEventListener("hidden.bs.modal", handleModalHidden);
  modalElement?.addEventListener("show.bs.modal", handleModalShow);
  // Deep-link ke mode edit (?edit=1): cukup tampilkan modal; event "show.bs.modal"
  // akan memuat lookups lalu hydrate form lewat handleModalShow.
  if (
    props.task &&
    canEditTask.value &&
    String(route.query.edit ?? "") === "1" &&
    modalElement
  ) {
    Modal.getOrCreateInstance(modalElement).show();
  } else if (props.task && String(route.query.edit ?? "") === "1") {
    const query = { ...route.query };
    delete query.edit;
    void router.replace({ path: routes.App.Task, query });
  }
});

watch([canAddTask, canEditTask], () => {
  const allowed = isEditing.value ? canEditTask.value : canAddTask.value;
  if (allowed) return;

  allowModalClose = true;
  const modalElement = document.getElementById(modalId.value);
  if (modalElement) Modal.getOrCreateInstance(modalElement).hide();
});

onBeforeUnmount(() => {
  stopCamera();
  if (photoPreview.value) URL.revokeObjectURL(photoPreview.value);
  const modalElement = document.getElementById(modalId.value);
  modalElement?.removeEventListener("hide.bs.modal", handleModalHide);
  modalElement?.removeEventListener("hidden.bs.modal", handleModalHidden);
  modalElement?.removeEventListener("show.bs.modal", handleModalShow);
  window.removeEventListener("beforeunload", warnBeforeUnload);
});

onMounted(() => window.addEventListener("beforeunload", warnBeforeUnload));
</script>

<style scoped>
.task-form-modal {
  max-height: calc(100vh - 2rem);
  overflow: hidden;
  border: 0;
  border-radius: 18px;
}

.task-form-modal > form {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  overflow: hidden;
}

.task-form-modal .modal-body {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.task-form-modal .modal-footer {
  flex: 0 0 auto;
  background: var(--white, #fff);
}

.form-section {
  padding: 22px;
  margin-bottom: 20px;
  border: 1px solid var(--recent-dashed-border, #e6e8eb);
  border-radius: 14px;
  background: var(--white, #fff);
}

.section-heading {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 20px;
}

.section-heading h5,
.section-heading p {
  margin: 0;
}

.auto-filled-input,
.auto-filled-input:focus {
  color: #000 !important;
  font-weight: 400;
  background: #eef2f5 !important;
  opacity: 1;
}

.task-name-input .form-control {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.task-name-edit {
  display: inline-flex;
  flex: 0 0 44px;
  align-items: center;
  justify-content: center;
  width: 44px;
  padding: 0;
  color: #ffffff !important;
  background-color: var(--bg-sidebar, var(--theme-default)) !important;
  border-color: var(--bg-sidebar, var(--theme-default)) !important;
}

.task-name-edit:hover,
.task-name-edit:focus-visible {
  color: #ffffff !important;
  background-color: var(--color-primary-dark, var(--theme-default)) !important;
  border-color: var(--color-primary-dark, var(--theme-default)) !important;
}

.task-name-edit:focus-visible {
  box-shadow: 0 0 0 0.2rem rgba(var(--app-primary-rgb), 0.24);
}

.task-name-edit :deep(svg) {
  display: block !important;
  width: 17px !important;
  height: 17px !important;
  color: #ffffff !important;
  stroke: #ffffff !important;
  fill: none !important;
  opacity: 1 !important;
  visibility: visible !important;
}

.task-name-edit :deep(.vue-feather) {
  display: inline-flex !important;
  width: 17px !important;
  height: 17px !important;
  align-items: center;
  justify-content: center;
  overflow: visible !important;
  color: #ffffff !important;
  line-height: 1;
  opacity: 1 !important;
  visibility: visible !important;
}

.section-heading p {
  color: #767b84;
  font-size: 13px;
}

.section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  border-radius: 10px;
  color: var(--app-primary, #18a6e4);
  background: rgba(var(--app-primary-rgb, 24, 166, 228), 0.1);
}

.project-choice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 170px;
  padding: 12px 16px;
  border: 1px solid #dfe3e8;
  border-radius: 10px;
  cursor: pointer;
  transition: 0.2s ease;
}

.project-choice.active {
  color: var(--theme-default);
  border-color: var(--theme-default);
  background: rgba(0, 102, 102, 0.07);
}

.pipeline-box {
  display: grid;
  grid-template-columns: minmax(180px, 0.8fr) auto minmax(260px, 1.2fr);
  gap: 18px;
  align-items: center;
  padding: 18px;
  border-radius: 12px;
  background: #f7f9fa;
}

.current-stage {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.current-stage span {
  color: #767b84;
  font-size: 12px;
}

.current-stage strong {
  font-size: 15px;
}

.new-stage .form-label {
  margin-bottom: 6px;
}

.pipeline-arrow {
  color: var(--theme-default);
}

.evidence-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 145px;
  padding: 16px;
  border: 1px dashed #cbd1d8;
  border-radius: 12px;
}

.evidence-error {
  border-color: var(--bs-danger);
}

.evidence-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
}

.evidence-actions--primary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
}

.evidence-actions--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.evidence-main-button {
  display: inline-flex;
  min-height: 54px;
  align-items: center;
  justify-content: center;
  padding: 10px 18px;
  border-radius: 9px;
  white-space: nowrap;
}

.evidence-main-button :deep(svg),
.icon-button :deep(svg) {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.evidence-main-button :deep(.vue-feather),
.icon-button :deep(.vue-feather) {
  fill: none !important;
  stroke: currentColor !important;
  stroke-width: 2;
}

.evidence-main-button :deep(.solar-icon) {
  width: 18px;
  height: 18px;
  fill: currentColor;
  stroke: none !important;
}

.evidence-main-button :deep(.solar-icon *) {
  stroke: none !important;
}

.icon-button {
  display: inline-flex;
  width: 54px;
  height: 54px;
  flex: 0 0 54px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 9px;
}

.camera-preview {
  width: 100%;
  max-height: 320px;
  object-fit: cover;
  border-radius: 9px;
  background: #111827;
}

.photo-preview {
  display: block;
  width: 100%;
  max-height: 220px;
  object-fit: cover;
  border-radius: 9px;
}

.photo-preview-trigger {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  overflow: hidden;
  color: inherit;
  text-align: initial;
  border: 0;
  border-radius: 9px;
  background: #0b1220;
  cursor: pointer;
}

.photo-preview-trigger:focus-visible {
  outline: 3px solid rgba(var(--app-primary-rgb), 0.3);
  outline-offset: 2px;
}

.photo-preview-zoom {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  border-radius: 999px;
  background: rgba(5, 18, 32, 0.78);
  backdrop-filter: blur(6px);
}

.photo-lightbox {
  position: fixed;
  z-index: 2000;
  inset: 0;
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  padding: 18px;
  color: #ffffff;
  background: rgba(0, 0, 0, 0.96);
  outline: none;
}

.photo-lightbox__header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 0 14px;
}

.photo-lightbox__header > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.photo-lightbox__header strong {
  font-size: 18px;
}

.photo-lightbox__header small,
.photo-lightbox__hint {
  color: #aab4c3;
}

.photo-lightbox__close {
  display: inline-flex;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
}

.photo-lightbox__close:hover,
.photo-lightbox__close:focus-visible {
  background: rgba(255, 255, 255, 0.22);
}

.photo-lightbox__content {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
}

.photo-lightbox__image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
}

.photo-lightbox__hint {
  flex: 0 0 auto;
  margin: 14px 0 0;
  font-size: 12px;
  text-align: center;
}

.location-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.address-loading {
  display: flex;
  min-height: 86px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  color: #767b84;
  border: 1px solid #d9dee5;
  border-radius: 9px;
  background: #f8fafc;
}

.location-address-input {
  min-height: 86px;
  resize: vertical;
}

@media (max-width: 767px) {
  .task-form-dialog {
    min-height: calc(100% - 1rem);
    margin: 0.5rem;
  }

  .task-form-modal {
    max-height: calc(100vh - 1rem);
  }

  .form-section {
    padding: 16px;
  }

  .pipeline-box {
    grid-template-columns: 1fr;
  }

  .pipeline-arrow {
    transform: rotate(90deg);
  }

  .evidence-actions--split {
    grid-template-columns: 1fr;
  }
}
</style>
