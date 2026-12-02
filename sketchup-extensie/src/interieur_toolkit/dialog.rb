module InterieurToolkit
  # Het paneel (HtmlDialog) en de koppeling tussen JavaScript-acties en Ruby.
  module Dialog
    @handlers = {}

    class << self
      # Registreer een actie die het paneel kan aanroepen: Dialog.on('lights.list') { |data| ... }
      def on(action, &block)
        @handlers[action] = block
      end

      def show(tab = nil)
        @dialog ||= build
        if @dialog.visible?
          @dialog.bring_to_front
        else
          @dialog.show
        end
        @pending_tab = tab
        open_tab(tab) if tab && @ready
      end

      def visible?
        @dialog && @dialog.visible?
      end

      # Stuur een gebeurtenis naar het paneel (bijv. selectie gewijzigd).
      def emit(event, payload = {})
        return unless visible? && @ready
        script(%(window.App && App.event(#{JSON.generate(event)}, #{JSON.generate(payload)})))
      end

      def open_tab(tab)
        script(%(window.App && App.openTab(#{JSON.generate(tab)})))
      end

      private

      def build
        dlg = UI::HtmlDialog.new(
          dialog_title: 'Interieur Toolkit',
          preferences_key: 'InterieurToolkit.panel',
          scrollable: true, resizable: true,
          width: 430, height: 760, min_width: 360, min_height: 420,
          style: UI::HtmlDialog::STYLE_DIALOG
        )
        dlg.set_file(File.join(ROOT, 'ui', 'index.html'))
        dlg.add_action_callback('call') do |_ctx, id, action, payload|
          handle(id, action.to_s, payload)
        end
        dlg.add_action_callback('ready') do |_ctx|
          @ready = true
          open_tab(@pending_tab) if @pending_tab
        end
        dlg.set_on_closed { @ready = false }
        dlg
      end

      def handle(id, action, payload)
        data = payload.to_s.empty? ? {} : JSON.parse(payload.to_s)
        handler = @handlers[action]
        raise UserError, "Onbekende actie: #{action}" unless handler
        reply(id, true, handler.call(data))
      rescue UserError, ArgumentError => e
        reply(id, false, e.message)
      rescue StandardError => e
        puts "[Interieur Toolkit] #{action}: #{e.class}: #{e.message}\n#{e.backtrace.first(8).join("\n")}"
        reply(id, false, "Er ging iets mis (#{e.message}). Details staan in de Ruby-console.")
      end

      def reply(id, ok, result)
        script(%(App.reply(#{JSON.generate(id)}, #{ok ? 'true' : 'false'}, #{JSON.generate('r' => result)})))
      end

      def script(js)
        @dialog.execute_script(js) if @dialog
      end
    end
  end
end
