require 'base64'
require 'tmpdir'
require 'fileutils'

module InterieurToolkit
  # Eigen materiaalbibliotheek (.skm-bestanden in een map, bijv. op de bureau-server)
  # en snel beheer van materialen in het model.
  module Materials
    PREF = 'InterieurToolkit'.freeze

    class << self
      include Util

      def folder
        Sketchup.read_default(PREF, 'library_folder', '')
      end

      def library
        f = folder
        return [] if f.empty? || !File.directory?(f)
        Dir.glob(File.join(f, '**', '*.skm')).first(600).map do |path|
          rel = path.sub(f, '').sub(%r{\A[/\\]}, '')
          { 'path' => rel, 'name' => File.basename(path, '.skm'), 'group' => File.dirname(rel) == '.' ? '' : File.dirname(rel) }
        end.sort_by { |m| [m['group'].downcase, m['name'].downcase] }
      end

      def model_materials
        dir = File.join(Dir.tmpdir, 'interieur_toolkit_thumbs')
        FileUtils.mkdir_p(dir)
        model.materials.sort_by { |m| m.display_name.downcase }.first(300).each_with_index.map do |m, i|
          tex = m.texture
          {
            'name' => m.name, 'label' => m.display_name, 'color' => color_hex(m.color),
            'texture' => tex ? { 'w_mm' => to_mm(tex.width).round, 'h_mm' => to_mm(tex.height).round,
                                 'px' => "#{tex.image_width}×#{tex.image_height}" } : nil,
            'thumb' => thumbnail(m, File.join(dir, "m#{i}.png")),
            'enscape' => (m.attribute_dictionaries || []).any? { |d| d.name =~ /enscape/i }
          }
        end
      end

      def thumbnail(mat, path)
        return nil unless mat.texture && mat.respond_to?(:write_thumbnail)
        mat.write_thumbnail(path, 48)
        "data:image/png;base64,#{Base64.strict_encode64(File.binread(path))}"
      rescue StandardError
        nil
      end

      def state
        { 'folder' => folder, 'library' => library, 'materials' => model_materials }
      end

      def choose_folder(_data)
        dir = UI.select_directory(title: 'Kies de map met je materialen (.skm)')
        Sketchup.write_default(PREF, 'library_folder', dir) if dir
        state
      end

      def load_files(data)
        f = folder
        raise UserError, 'Kies eerst een bibliotheekmap.' if f.empty?
        unless model.materials.respond_to?(:load)
          raise UserError, 'Materialen laden vanuit een bestand kan vanaf SketchUp 2017.'
        end
        loaded = []
        operation('Materialen laden') do
          Array(data['paths']).each do |rel|
            full = File.expand_path(File.join(f, rel))
            next unless full.start_with?(File.expand_path(f)) && File.file?(full)
            loaded << model.materials.load(full).display_name
          end
        end
        state.merge('loaded' => loaded)
      end

      def export(data)
        f = folder
        raise UserError, 'Kies eerst een bibliotheekmap.' if f.empty?
        saved = []
        Array(data['names']).each do |name|
          m = model.materials[name]
          next unless m
          file = File.join(f, "#{m.display_name.gsub(/[\\\/:*?"<>|]/, '_')}.skm")
          saved << File.basename(file) if m.save_as(file)
        end
        state.merge('saved' => saved)
      end

      # Echte afmeting van de textuur (breedte in mm; hoogte volgt de verhouding).
      def texture_size(data)
        m = model.materials[data['name'].to_s]
        raise UserError, 'Materiaal niet gevonden.' unless m
        raise UserError, 'Dit materiaal heeft geen textuur.' unless m.texture
        w = mm(data['width_mm'].to_f)
        raise UserError, 'Breedte moet groter zijn dan 0 mm.' unless w > 0
        ratio = m.texture.image_height.to_f / m.texture.image_width
        operation('Textuurmaat') { m.texture.size = [w, w * ratio] }
        state
      end

      def paint(data)
        m = model.materials[data['name'].to_s]
        raise UserError, 'Materiaal niet gevonden.' unless m
        ents = selection.select { |e| e.respond_to?(:material=) }
        raise UserError, 'Selecteer eerst vlakken of objecten.' if ents.empty?
        operation('Materiaal toepassen') { ents.each { |e| e.material = m } }
        { 'painted' => ents.size }
      end

      def create(data)
        name = data['name'].to_s.strip
        raise UserError, 'Geef het materiaal een naam.' if name.empty?
        raise UserError, "Er bestaat al een materiaal \"#{name}\"." if model.materials[name]
        operation('Materiaal maken') { material(name, data['color'] || '#CCCCCC') }
        state
      end
    end

    Dialog.on('materials.state') { |_d| Materials.state }
    Dialog.on('materials.folder') { |d| Materials.choose_folder(d) }
    Dialog.on('materials.load') { |d| Materials.load_files(d) }
    Dialog.on('materials.export') { |d| Materials.export(d) }
    Dialog.on('materials.size') { |d| Materials.texture_size(d) }
    Dialog.on('materials.paint') { |d| Materials.paint(d) }
    Dialog.on('materials.create') { |d| Materials.create(d) }
  end
end
