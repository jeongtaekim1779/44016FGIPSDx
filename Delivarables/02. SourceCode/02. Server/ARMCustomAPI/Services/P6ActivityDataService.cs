using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Services
{
    public class P6ActivityDataService
    {
        private readonly ApplicationDbContext _dbContext;

        public P6ActivityDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task<List<FGIP_P6_ACTIVITY_DETAILS>> GetP6ActivityDetailsByConfig(string config)
        {
            return await _dbContext.FGIP_P6_ACTIVITY_DETAILS
                                   .Where(x => x.CONFIG == config)
                                   .OrderBy(x => x.ID)
                                   .ToListAsync();
        }

        public async Task<bool> SaveP6ActivityDetailsWithConfigReset(string config, List<FGIP_P6_ACTIVITY_DETAILS> activities)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();
            try
            {
                var existingActivities = await _dbContext.FGIP_P6_ACTIVITY_DETAILS.Where(x => x.CONFIG == config).ToListAsync();

                if (existingActivities.Any())
                {
                    _dbContext.FGIP_P6_ACTIVITY_DETAILS.RemoveRange(existingActivities);
                    await _dbContext.SaveChangesAsync();
                    Console.WriteLine($"Removed {existingActivities.Count} existing activities for config '{config}'.");
                }
                else
                {
                    Console.WriteLine($"No existing activities found for config '{config}'. Proceeding with insert.");
                }

                if (activities.Any())
                {
                    foreach (var activity in activities)
                    {
                        activity.CONFIG = config;
                    }

                    _dbContext.FGIP_P6_ACTIVITY_DETAILS.AddRange(activities);
                    await _dbContext.SaveChangesAsync();
                    Console.WriteLine($"Inserted {activities.Count} new activities for config '{config}'.");
                }
                else
                {
                    Console.WriteLine($"No new activities provided for config '{config}'. Only deletion was performed (if applicable).");
                }

                await transaction.CommitAsync();
                Console.WriteLine($"Transaction committed successfully for config '{config}'.");
                return true;
            }
            catch (DbUpdateException ex)
            {
                await transaction.RollbackAsync();
                Console.Error.WriteLine($"Database update error during transaction for config '{config}': {ex.Message}");
                Console.Error.WriteLine($"Inner Exception: {ex.InnerException?.Message}");
                return false;
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync(); 
                Console.Error.WriteLine($"Error during transaction for config '{config}': {ex.Message}");
                return false;
            }
        }
        #endregion


        #region Private Methods
        #endregion
    }
}
