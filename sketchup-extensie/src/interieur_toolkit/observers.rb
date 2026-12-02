module InterieurToolkit
  # Houdt het paneel bij als de selectie of het model verandert.
  module Observers
    class SelectionWatcher < Sketchup::SelectionObserver
      def onSelectionBulkChange(_selection)
        notify
      end

      def onSelectionCleared(_selection)
        notify
      end

      def notify
        return unless Dialog.visible?
        # Even wachten zodat snelle selectiewijzigingen samen één update geven.
        UI.stop_timer(@timer) if @timer
        @timer = UI.start_timer(0.15, false) do
          @timer = nil
          Dialog.emit('selection', Observers.summary)
        end
      end
    end

    class ModelWatcher < Sketchup::AppObserver
      def onNewModel(model)
        Observers.attach_to(model)
        Dialog.emit('model')
      end

      def onOpenModel(model)
        Observers.attach_to(model)
        Dialog.emit('model')
      end

      def expectsStartupModelNotifications
        true
      end
    end

    class << self
      def attach
        @selection_watcher ||= SelectionWatcher.new
        Sketchup.add_observer(ModelWatcher.new)
        attach_to(Sketchup.active_model)
      end

      def attach_to(model)
        return unless model
        model.selection.remove_observer(@selection_watcher)
        model.selection.add_observer(@selection_watcher)
      end

      def summary
        sel = Sketchup.active_model.selection
        {
          'count' => sel.size,
          'faces' => sel.grep(Sketchup::Face).size,
          'edges' => sel.grep(Sketchup::Edge).size,
          'lamps' => Lights.selected_lamps.size,
          'cabinet' => Cabinets.selected_cabinet ? true : false,
          'light_candidate' => Lights.light_candidate ? Lights.light_candidate_info : nil
        }
      end
    end

    Dialog.on('selection') { |_d| Observers.summary }
  end
end
