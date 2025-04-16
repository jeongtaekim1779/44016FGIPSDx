using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using DocumentFormat.OpenXml.Drawing.Diagrams;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services._5D
{
    public class TagDataService
    {
        private readonly ApplicationDbContext _dbContext;

        public TagDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCivil5DDataAsync(string config)
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                //await DeleteAllCivil5DDataAsync();
                //await DeleteAllCivil5DTagRelDataAsync(config);
                //await DeleteAllCivil5DChartDataAsync(config);

                //await InsertCivil5DDataAsync(config);
                
                await transaction.CommitAsync();
            }
            catch (Exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_5D_TAG>> GetTagsDataByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_5D_TAG
                           .Where(x => x.CONFIG == config && x.ARM5DDISCIPLINE == discipline)                        
                           .OrderBy(x => x.Name)
                           .ToListAsync();
        }

        public async Task<List<FGIP_5D_TAG>> GetTagsDataByConfigAndDisciplineAndCategory(string config, string discipline, string category)
        {
            return await _dbContext.FGIP_5D_TAG
                           .Where(x => x.CONFIG == config && x.ARM5DDISCIPLINE == discipline && x.ARM5DCATEGORIES == category)
                           .OrderBy(x => x.Name)
                           .ToListAsync();
        }
        #endregion

        #region Private Methods

        #endregion
    }
}

