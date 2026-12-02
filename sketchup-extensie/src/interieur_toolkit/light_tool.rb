module InterieurToolkit
  # Interactief gereedschap: klik op een plafond, wand of object om een lamp te plaatsen.
  # Shift ingedrukt houden = richting vastzetten op recht naar beneden.
  # Pijltjes omhoog/omlaag = afstand tot het vlak in stappen van 10 mm.
  class LightTool
    include Util

    def initialize(definition, data)
      @defn = definition
      @data = data.dup
      @offset = (data['surface_offset'] || 0).to_f
      @ip = Sketchup::InputPoint.new
      @placed = 0
    end

    def activate
      update_status
    end

    def deactivate(view)
      view.invalidate
    end

    def resume(view)
      update_status
      view.invalidate
    end

    def onCancel(_reason, view)
      Sketchup.active_model.select_tool(nil)
      view.invalidate
    end

    def onMouseMove(_flags, x, y, view)
      @ip.pick(view, x, y)
      view.tooltip = @ip.tooltip if @ip.valid?
      view.invalidate
    end

    def onKeyDown(key, _repeat, _flags, view)
      @shift = true if key == VK_SHIFT
      if key == VK_UP
        @offset += 10
      elsif key == VK_DOWN
        @offset -= 10
      end
      update_status
      view.invalidate
      false
    end

    def onKeyUp(key, _repeat, _flags, view)
      @shift = false if key == VK_SHIFT
      view.invalidate
      false
    end

    def onLButtonDown(_flags, x, y, view)
      @ip.pick(view, x, y)
      return unless @ip.valid?
      point, normal = target(view)
      operation('Lamp plaatsen') do
        Lights.add_lamp(@defn, point, normal, @data.merge('surface_offset' => @offset))
      end
      @placed += 1
      update_status
      Dialog.emit('lights.changed')
    end

    def target(view)
      point = @ip.position
      normal = if @shift || !@ip.face
                 Geom::Vector3d.new(0, 0, -1)
               else
                 n = @ip.face.normal.transform(@ip.transformation).normalize
                 n.dot(view.camera.direction) > 0 ? n.reverse : n
               end
      [point, normal]
    end

    def draw(view)
      return unless @ip.valid?
      @ip.draw(view)
      point, normal = target(view)
      t = Geom::Transformation.new(point, normal)
      r = mm(60)
      circle = Array.new(25) { |i| a = 2 * Math::PI * i / 24; Geom::Point3d.new(r * Math.cos(a), r * Math.sin(a), 0).transform(t) }
      view.drawing_color = Sketchup::Color.new(226, 150, 60)
      view.line_width = 2
      view.draw(GL_LINE_STRIP, circle)
      view.draw(GL_LINES, [point, point.offset(normal, mm(250))])
    end

    def getExtents
      bb = Geom::BoundingBox.new
      bb.add(@ip.position) if @ip.valid?
      bb
    end

    private

    def update_status
      name = @defn.get_attribute(DICT, 'lt_name') || @defn.name
      Sketchup.status_text = "Lamp plaatsen: #{name}. Klik op een vlak. Shift = recht omlaag. " \
                             "Pijl omhoog/omlaag = afstand tot vlak (#{@offset.round} mm). Esc = stoppen. Geplaatst: #{@placed}"
    end
  end
end
