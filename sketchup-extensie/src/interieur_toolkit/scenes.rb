module InterieurToolkit
  # Standaardcamera's en scènes. Enscape's batch-rendering werkt op SketchUp-scènes,
  # dus alle combinaties als scène = in één keer alles renderen.
  module Scenes
    FLAG_CAMERA = 1
    FLAG_SHADOW = 4
    FLAG_LAYERS = 32

    class << self
      include Util

      def state
        cam = model.active_view.camera
        {
          'scenes' => model.pages.map do |p|
            { 'name' => p.name, 'camera' => p.use_camera?, 'sun' => p.use_shadow_info?, 'tags' => p.use_hidden_layers? }
          end,
          'selected' => model.pages.selected_page && model.pages.selected_page.name,
          'camera' => { 'eye_mm' => to_mm(cam.eye.z).round, 'fov' => cam.fov.round(1), 'perspective' => cam.perspective? },
          'sun_presets' => Sun.presets.map { |p| p['name'] },
          'light_presets' => Presets.list('light_presets').map { |p| p['name'] },
          'tag_presets' => Presets.list('tag_presets').map { |p| p['name'] }
        }
      end

      # Ooghoogte, lens en tweepuntsperspectief (verticale lijnen blijven verticaal).
      def standard_camera(data)
        view = model.active_view
        cam = view.camera
        floor = mm(data['floor_mm'] || 0)
        z = floor + mm(data['eye_mm'] || 1600)
        eye = Geom::Point3d.new(cam.eye.x, cam.eye.y, z)
        target = cam.target.clone
        if data['two_point'] != false
          dir = cam.direction.clone
          dir.z = 0
          dir = Geom::Vector3d.new(1, 0, 0) if dir.length.zero?
          target = eye.offset(dir.normalize, mm(3000))
        end
        fov = (data['fov'] || 60).to_f.clamp(10, 120)
        view.camera = Sketchup::Camera.new(eye, target, Z_AXIS, true, fov)
        state
      end

      def flags(data)
        f = FLAG_CAMERA
        f |= FLAG_SHADOW if data['sun'] != false
        f |= FLAG_LAYERS if data['tags'] != false
        f
      end

      def add_scene(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef de scène een naam.' if name.empty?
        operation('Scène toevoegen') do
          model.pages.add(unique_page_name(name), flags(data))
        end
        state
      end

      # Maakt voor elke basisscène × zon-preset × lichtscène × tag-preset een eigen scène.
      def generate(data)
        bases = Array(data['bases']).map { |n| model.pages[n] }.compact
        raise UserError, 'Kies minimaal één basisscène (een standpunt).' if bases.empty?
        suns = Array(data['suns']); suns = [nil] if suns.empty?
        lights = Array(data['lights']); lights = [nil] if lights.empty?
        tagps = Array(data['tagsets']); tagps = [nil] if tagps.empty?
        total = bases.size * suns.size * lights.size * tagps.size
        raise UserError, "Dat worden #{total} scènes; kies minder combinaties (max 120)." if total > 120
        view = model.active_view
        created = []
        operation("#{total} scènes maken") do
          bases.each do |base|
            suns.each do |sun|
              lights.each do |light|
                tagps.each do |tagp|
                  view.camera = base.camera
                  Sun.apply_preset('name' => sun) if sun
                  Presets.apply('tag_presets', tagp) if tagp
                  Presets.apply('light_presets', light) if light
                  name = [base.name, sun, tagp, light].compact.join(' · ')
                  page = model.pages.add(unique_page_name(name), FLAG_CAMERA | FLAG_SHADOW | FLAG_LAYERS)
                  page.description = 'Gemaakt met Interieur Toolkit'
                  created << page.name
                end
              end
            end
          end
        end
        state.merge('created' => created)
      end

      def go(data)
        page = model.pages[data['name'].to_s]
        raise UserError, 'Deze scène bestaat niet meer.' unless page
        model.pages.selected_page = page
        state
      end

      def update(data)
        page = model.pages[data['name'].to_s]
        raise UserError, 'Deze scène bestaat niet meer.' unless page
        operation('Scène bijwerken') { page.update(flags(data)) }
        state
      end

      def delete(data)
        names = Array(data['names'])
        operation('Scènes verwijderen') do
          names.each { |n| (p = model.pages[n]) && model.pages.erase(p) }
        end
        state
      end
    end

    Dialog.on('scenes.state') { |_d| Scenes.state }
    Dialog.on('scenes.camera') { |d| Scenes.standard_camera(d) }
    Dialog.on('scenes.add') { |d| Scenes.add_scene(d) }
    Dialog.on('scenes.generate') { |d| Scenes.generate(d) }
    Dialog.on('scenes.go') { |d| Scenes.go(d) }
    Dialog.on('scenes.update') { |d| Scenes.update(d) }
    Dialog.on('scenes.delete') { |d| Scenes.delete(d) }
  end
end
